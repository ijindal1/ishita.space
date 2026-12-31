import {
  WebGLRenderer,WebGLRenderTarget,PerspectiveCamera,OrthographicCamera,
  Scene,PlaneGeometry,Mesh,ShaderMaterial,Vector2,Vector3,MathUtils,TextureLoader,LinearMipmapLinearFilter
} from 'three';
import {Breeze,drift,stemState,sway} from './breeze.js';
import {sky} from './sky.js';
import {sunlight} from './landscape.js';
import {atlasFor} from './corolla.js';
import {tulip} from './botany.js';
import {pollen} from './pollen.js';
import {printShader} from './print.js';

const {sin,cos,hypot,min,max,abs}=Math;
const {clamp,lerp,smoothstep}=MathUtils;

export async function startGarden(canvas){
  const renderer=new WebGLRenderer({canvas,alpha:false,powerPreference:'low-power',antialias:false});
  const {light,weather,update,cast}=sunlight(),loader=new TextureLoader();
  const [panorama,clouds,pine,...petals]=await Promise.all([
    loader.loadAsync('/garden/meadow.webp'),
    loader.loadAsync('/garden/afternoon.webp'),loader.loadAsync('/garden/pine.jpg'),
    loader.loadAsync('/garden/specimens.webp'),
    loader.loadAsync('/garden/specimens-b.webp')
  ]);
  const target=new WebGLRenderTarget(1,1,{depthBuffer:true});
  // A pyramid of the actual lit scene supplies the optical bloom. A flower
  // passing in front of the sun shades the lens as well as its neighbours.
  target.texture.generateMipmaps=true;
  target.texture.minFilter=LinearMipmapLinearFilter;
  const world=new Scene(),camera=new PerspectiveCamera(45,1,.01,60);
  camera.layers.enable(1);
  const distance=sky(panorama,clouds,weather,pine);
  world.add(distance);
  const dust=pollen(), wisps=[pollen(true),pollen(true),pollen(true)];
  const grains=[dust,...wisps];
  for(const g of grains)world.add(g.cloud);
  const screen=new Scene(),ortho=new OrthographicCamera(-1,1,1,-1,0,2);
  const ink=new ShaderMaterial({
    uniforms:{...weather,sceneMap:{value:target.texture},size:{value:new Vector2()},scalePrint:{value:1}},
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:printShader, depthTest:false,depthWrite:false
  });
  screen.add(new Mesh(new PlaneGeometry(2,2),ink));
  let flowers=[],seconds=0,previous=0,width=0,height=0,scale=1,request=0,active=true;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduce.matches;
  const air=new Breeze(),ptr=new Vector2(),press=new Vector2();
  let pressed=false,moved=0;
  const projected=new Vector3();

  function plant(seed,x,y,h,tilt,color,z,n,depth){
    const d=2*z*Math.tan(Math.PI*camera.fov/360);
    const size=h*d;
    const stem=max(1.05,(1.14-y)/h-.42);
    const mesh=tulip(seed,stem,tilt,color,n,depth);
    Object.assign(mesh.material.uniforms,light,{pigment:{value:petals[atlasFor(seed)]}});
    mesh.position.set((x-.5)*d*camera.aspect-tilt*.42*size,(.5-y)*d-.46*size,-z);
    mesh.scale.setScalar(size);
    world.add(mesh);
    flowers.push({mesh,seed,size,x,y,h,stem:stemState(seed,h),open:0,opening:0,
      until:-1,touched:-10,lastPuff:-10,screen:new Vector2(x,y),visibleH:h});
  }
  const portrait=()=>width/height<=.86;
  function layout(){
    for(const {mesh} of flowers){world.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}
    flowers=[];
    for(const g of grains)g.clear();
    const aspect=width/height;
    camera.aspect=aspect;camera.updateProjectionMatrix();
    // Look up from below the flower heads. The far field stays in the shadow at the bottom.
    const wide=smoothstep(aspect,.86,1.62);
    distance.material.uniforms.aspect.value=aspect;
    const crop=lerp(.392,.815,smoothstep(aspect,.4,1.68));
    panorama.repeat.set(crop,.874);
    panorama.offset.set(.322-crop*.39,.106);
    // Both layouts have the same three flowers. The outer two rise from below
    // the frame, and drift outward as the camera comes into the garden.
    const copy=document.getElementById('works').getBoundingClientRect();
    if(portrait()){
      // Leave room for the stem, also at the nearest point.
      const h=min(aspect*.556,.348,(.86-(copy.bottom+22)/height)/1.2);
      const y=max(.553,(copy.bottom+22)/height+.54*h);
      plant(7,.625,y,h,-.244,0,3.9,62,0);
      // Two tulips close to the viewer rise from below the screen into the light.
      plant(32,.10,.89,min(aspect*.465,.3),.113,1,4.7,56,.02);
      plant(57,.93,.955,min(aspect*.39,.25),-.104,-.72,5.4,50,.03);
    }else{
      const panoramic=smoothstep(aspect,1.63,2.34);
      const x=lerp(.706,.638,wide)-.042*panoramic;
      const h=min(aspect*.352,.482)+.054*panoramic;
      const y=lerp(.505,.485,wide)+.004*panoramic;
      plant(7,x,y,h,-.246,0,3.9,62,0);
      // Two tulips close to the viewer rise from below the screen into the light,
      // one on either side of the words.
      const red=min(aspect*.27,.435),pink=min(aspect*.22,.35);
      plant(32,.283-.6*red/aspect,.872,red,.113,1,5.2,56,.02);
      plant(57,.748+.55*pink/aspect,.89,pink,-.104,-.72,6.2,50,.03);
    }
    air.reset();
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    scale=min(devicePixelRatio||1,2,Math.sqrt(2400000/(w*h)));
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
    target.setSize(canvas.width,canvas.height);
    ink.uniforms.size.value.set(canvas.width,canvas.height);
    ink.uniforms.scalePrint.value=max(.9,min(1.38,canvas.height/1030));
    const rebuild=!height||portrait()!==(w/h<=.86)||abs(width/height-w/h)>.064||abs(width-w)>2
      ||(portrait()&&abs(height-h)>2);
    width=w;height=h;
    if(rebuild) layout();
    invalidate();
  }
  let resizing;
  const observer=new ResizeObserver(()=>{
    clearTimeout(resizing);resizing=setTimeout(resize,95);
  });
  observer.observe(canvas);
  function locate(p){
    let best=null;
    for(const flower of flowers){
      const dx=(p.x-flower.screen.x)*width/height,dy=p.y-flower.screen.y;
      if(hypot(dx,dy)<flower.visibleH*.57 && (!best||flower.mesh.position.z>best.mesh.position.z)) best=flower;
    }
    return best;
  }
  function bloom(chosen){
    if(!chosen)return;
    if(paused){
      chosen.open=chosen.open>.5?0:1;
      chosen.opening=0;
      chosen.until=chosen.open?seconds+5.6:-1;
    }else{
      chosen.until=seconds+5.6;
      dust.start(chosen,seconds,ink.uniforms.scalePrint.value);
    }
    invalidate();
  }
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.code==='Space'){
      e.preventDefault();
      if(!e.repeat)bloom(flowers[0]);
    }
  });
  function gesture(e){
    if(!e.isPrimary || !width)return;
    if(e.target.closest('a,button,footer,[popover]')){leave();return}
    const x=e.clientX/width,y=e.clientY/height;
    ptr.set(x,y);
    const hit=locate(ptr);
    canvas.style.cursor=hit?'pointer':'default';
    if(e.type==='pointerdown'){
      pressed=e.button===0;press.copy(ptr);moved=0;
      if(e.pointerType==='touch')air.lift();
    }
    if(pressed)moved=max(moved,hypot((x-press.x)*width,(y-press.y)*height));
    if(!paused && e.type!=='pointerup'){
      if(hit && e.type==='pointermove')hit.touched=seconds;
      const samples=e.getCoalescedEvents?.();
      for(const p of samples?.length?samples:[e])
        air.move(p.clientX/height,p.clientY/height,p.timeStamp*.001,seconds);
    }
    if(e.type==='pointerup'){
      if(pressed&&moved<10)bloom(hit);
      pressed=false;
      if(e.pointerType==='touch')leave();
    }
  }
  function leave(){
    pressed=false;
    air.lift();
    canvas.style.cursor='default';
  }
  for(const name of ['pointerdown','pointermove','pointerup'])window.addEventListener(name,gesture,{passive:true});
  document.documentElement.addEventListener('pointerleave',leave);
  window.addEventListener('pointercancel',leave);
  window.addEventListener('blur',leave);

  function tick(now){
    request=0;
    if(!active)return;
    if(!paused && previous && now-previous<14){invalidate();return;}
    const dt=paused?0:min(.075,(now-previous)*.001||.016);
    previous=now;seconds+=dt;
    air.advance(seconds);
    // Shallow dolly with a slower, off-axis glide. These periods slip
    // across each other so the return path changes from one pass to the next.
    const t=seconds;
    const wave=.5-.5*cos(.218*t+.29*sin(.337*t)+.17*sin(.086*t));
    const push=wave*(.63+.37*wave)*(.936+.064*cos(.133*t-1.77));
    const hero=flowers[0], a=camera.aspect, tall=portrait();
    const span=2*Math.tan(camera.fov*Math.PI/360);
    const z0=-hero.mesh.position.z;
    const approach=(tall?.57:.795)*push;
    const z=z0-approach;
    const sideways=.028*sin(.322*t+.48*sin(.191*t))+.013*sin(.519*t)+.018*sin(.133*t);
    const shiftX=tall?.068:lerp(.047,.028,smoothstep(a,1.35,2.2));
    // As a wide window gets shorter, ease off the upward tilt so the
    // upper petal still has daylight above it at the nearest point.
    const shiftY=tall?.032:-lerp(.067,.095,smoothstep(a,.86,1.66))+.051*smoothstep(a,1.68,2.28);
    const tx=hero.x+push*shiftX+sideways*(tall?.81:1.);
    const ty=hero.y+push*shiftY+.008*sin(.38*t+.32*sin(.147*t));
    camera.position.set(
      ((hero.x-.5)*z0-(tx-.5)*z)*span*a,
      ((.5-hero.y)*z0-(.5-ty)*z)*span,
      -approach);
    camera.updateMatrixWorld();
    update(camera,panorama,seconds);
    for(const f of flowers){
      const {mesh,seed,x}=f;
      const p=seed*.58,u=mesh.material.uniforms;
      const [breeze,windLeaf,windZ,breath]=drift(seconds,x,seed,f.h);
      const {stem}=f;
      f.visibleH=f.h*mesh.position.z/(mesh.position.z-camera.position.z);
      const pressure=air.strength(f.screen.x*width/height,f.screen.y,f.visibleH,seconds);
      // The flower emits once per pass, even if the hand has already moved on.
      if(dt>0 && seconds-f.touched<.19 && seconds-f.lastPuff>1.05 &&
          f.until<seconds && hypot(pressure.x,pressure.y)>.22){
        const wisp=wisps.find(g=>!g.cloud.visible);
        if(wisp){
          wisp.start(f,seconds,scale,pressure);
          wisp.cloud.visible=true;
          f.lastPuff=seconds;
        }
      }
      sway(stem,pressure,seconds,dt);
      const opening=f.until>seconds?1:0;
      f.opening+=((opening-f.open)*13-f.opening*5.8)*dt;
      f.open=clamp(f.open+f.opening*dt,0,1);
      u.clock.value=seconds+p;
      u.aperture.value=.012+.762*f.open+breath*.4;
      u.wind.value.set(breeze+stem.bend,windLeaf+stem.leaf,windZ+stem.nod);
      u.neckLag.value=stem.velocity*.083;
      const dx=u.wind.value.x;
      projected.copy(mesh.position);
      projected.x+=f.size*(1.36*dx+.45*u.slope.value);
      projected.y+=f.size*(.45-.14*f.open-dx*(u.slope.value+.35*dx));
      f.screen.copy(projected.project(camera));f.screen.set(.5+.5*f.screen.x,.5-.5*f.screen.y);
    }
    for(const g of grains)g.cloud.visible=false;
    cast(renderer,world);
    for(const g of grains)g.update(seconds);
    renderer.setRenderTarget(target);
    renderer.render(world,camera);
    renderer.setRenderTarget(null);
    renderer.render(screen,ortho);
    if(!canvas.classList.contains('ready'))canvas.classList.add('ready');
    if(!paused)invalidate();
  }
  function invalidate(){if(active&&!request)request=requestAnimationFrame(tick)}
  function setPaused(value){
    paused=value;
    previous=performance.now();
    if(value)air.reset();
    invalidate();
  }
  reduce.addEventListener('change',e=>setPaused(e.matches));
  document.addEventListener('visibilitychange',()=>{
    active=!document.hidden;previous=performance.now();leave();air.reset();invalidate();
  });
  canvas.addEventListener('webglcontextrestored',invalidate);
  await document.fonts.ready;
  resize();
  setPaused(paused);
}
