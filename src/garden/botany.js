import {BufferGeometry,Float32BufferAttribute,Mesh,ShaderMaterial,Vector3} from 'three';
import {corolla} from './corolla.js';
import {foliage} from './foliage.js';

// One indexed surface per plant. UVs follow the growth direction of each
// organ. Keep a separate hinge axis for each tepal and a bend weight per leaf.
export function tulip(seed, length, lean, color, detail, depth) {
  const pos=[],uv=[],samples=[],parts=[],faces=[];
  function surface(w,h,kind,id,axis,fn){
    let start=pos.length/3;
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const u=i/w,v=j/h;
      const [x,y,z,s=0,t=0]=fn(u,v);
      pos.push(x,y,z); samples.push(s,t);
      uv.push(u,v); parts.push(kind,id,axis);
      if(i<w&&j<h){
        let a=start+j*(w+1)+i,b=a+w+1;
        faces.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  corolla(surface,seed,detail);
  foliage(surface,seed,length,lean);
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setAttribute('organ',new Float32BufferAttribute(parts,3));
  geo.setAttribute('sampleUV',new Float32BufferAttribute(samples,2));
  geo.setIndex(faces);geo.computeVertexNormals();
  const uniforms={
    lengthStem:{value:length},slope:{value:lean},wind:{value:new Vector3()},
    aperture:{value:0},neckLag:{value:0},clock:{value:0},variety:{value:color},distanceTint:{value:depth}
  };
  const material=new ShaderMaterial({
    uniforms,vertexShader,fragmentShader,side:2
  });
  const flower=new Mesh(geo,material);flower.frustumCulled=false;
  return flower;
}

const vertexShader=`
uniform mat4 sunMatrix;
varying vec3 shadowCoord;
attribute vec3 organ;
attribute vec2 sampleUV;
varying vec2 inkUV;
uniform float lengthStem, slope, aperture, clock, neckLag;
uniform vec3 wind;
varying vec3 norm, loc, objectData;
varying vec2 st;
mat2 rot(float a) {
  return mat2(cos(a), sin(a),-sin(a),cos(a));
}
void main(){
  st=uv; objectData=organ; inkUV=sampleUV;
  vec3 q=position, n=normal;
  loc=q;
  float leaf=step(1.5,organ.x);
  if(organ.x<.5){
    vec3 axis=vec3(sin(organ.z),0.,cos(organ.z));
    float amount=aperture*(.78+.12*cos(organ.y*1.7))+.013*sin(.92*clock+organ.y);
    float angle=amount*(.074+.175*position.y);
    vec2 opening=rot(-angle)*vec2(dot(q,axis),q.y);
    q+=axis*(opening.x-dot(q,axis));q.y=opening.y;
    vec2 openingN=rot(-angle)*vec2(dot(n,axis),n.y);
    n+=axis*(openingN.x-dot(n,axis));n.y=openingN.y;
    float nod=-.041+wind.z;
    q.yz=rot(nod)*q.yz;n.yz=rot(nod)*n.yz;
    // Let the cup trail behind the bend of the stem by a few degrees.
    float tilt=-slope-wind.x*.8+neckLag;
    q.xy=rot(tilt)*q.xy;n.xy=rot(tilt)*n.xy;
  }else{
    float flex=pow(uv.y,2.)*leaf;
    q.x+=flex*(.023*sin(clock*.89+organ.z)+wind.y*.36);
    q.z+=flex*.018*cos(clock*1.12+organ.z);
  }
  float s=clamp(1.+q.y/lengthStem,0.,1.);
  if(organ.x<.5) s=1.;
  q.x+=wind.x*s*s;
  q.y-=wind.x*(slope+.35*wind.x)*s*s;
  q.z+=wind.z*s*s;
  // Reconstruct the neutral silhouette within this plant's cone of view.
  // Keep a little foreshortening and real parallax as the lens drifts.
  if(organ.x<.5){
    vec3 root=modelMatrix[3].xyz-cameraPosition;
    float k=length(modelMatrix[0].xyz);
    q.xy+=.91*position.z*(root.xy+q.xy*k)/root.z;
  }
  norm=normalMatrix*n;
  shadowCoord=(sunMatrix*modelMatrix*vec4(q,1.)).xyz*.5+.5;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
}
`;

const fragmentShader=`
uniform float variety, distanceTint;
uniform float radiance,lightTime;
uniform vec3 source;
uniform bool lightPass;
uniform sampler2D sunDepth, pigment;
varying vec2 inkUV;
varying vec3 shadowCoord;
// A petal just behind the first surface can still transmit light. Deeper
// stacks approach the cool ambient exposure. Widen the penumbra with distance.
float transmitted(){
  vec2 uv=shadowCoord.xy;
  if(any(lessThan(uv,vec2(.001)))||any(greaterThan(uv,vec2(.999))))return 1.;
  float delta=max(0.,shadowCoord.z-texture2D(sunDepth,uv).x);
  float radius=.00135+.0026*smoothstep(.001,.033,delta);
  float through=0.;
  for(int j=0;j<12;j++){
    float a=float(j)*2.39996;
    vec2 d=vec2(cos(a),sin(a)*1.52)*radius*sqrt(float(j)/12.);
    float thickness=shadowCoord.z-texture2D(sunDepth,uv+d).r;
    through+=exp(-64.*max(0.,thickness-.0012));
  }
  return through/12.;
}
// Two broad clouds moving in the light plane, shared by all the plants.
// Their shadows travel across the stems instead of sticking to the texture.
float skylight(){
  vec2 p=(shadowCoord.xy-.5)*vec2(14.,9.2);
  // A broken fringe inside the broad shadow gives each petal a different
  // exposure as it moves through the same light. Anchor it to the sun plane.
  float t=lightTime*.24;
  float u=.9*p.x-.46*p.y-t;
  float v=.39*p.x+.77*p.y;
  float w=u+.091*sin(3.4*v-.41*t)+.054*sin(5.7*u+v);
  float veil=.44*sin(2.37*w+.58*sin(v*2.7)+.6)
    +.28*sin(4.85*u-1.81*v+.42*t)
    +.19*cos(4.67*v+.82*u+.7*t)
    +.09*sin(9.17*w+3.8*v-.62*t);
  return radiance*(.29+.78*smoothstep(-.54,.26,veil));
}
varying vec3 norm, loc, objectData;
varying vec2 st;
void main(){
  vec4 petal=vec4(1.);
  if(objectData.x<.5){
    petal=texture2D(pigment,inkUV);
    if(petal.a<.56)discard;
  }
  if(lightPass){gl_FragColor=vec4(1.);return;}
  float lightThrough=transmitted();
  vec3 n=normalize(norm);
  if(!gl_FrontFacing)n=-n;
  vec3 incident=normalize(mat3(viewMatrix)*source);
  vec3 edgeDirection=normalize(vec3(incident.xy,.02));
  float l=dot(n,normalize(edgeDirection+vec3(0.,.19,.09)));
  float beam=skylight();
  float lit=beam*lightThrough;
  float rim=1.-abs(n.z);
  float x=st.x*2.-1., v=st.y, id=objectData.y;
  vec3 dark=vec3(.145,.107,.076);
  vec3 col;
  if(objectData.x<.5) {
    float h=loc.y;
    float warm=smoothstep(.78,.99,variety);
    float layer=step(2.5,id);
    // Separate cool fill from the transmitted peach light in the thin tissue.
    vec3 dye=petal.rgb;
    float intensity=dot(dye,vec3(.299,.587,.114));
    vec3 mauve=vec3(.932*dye.r+.028,dye.g*.923+.032,dye.b*.963+.063);
    mauve+=vec3(-.031,.036,.087)*smoothstep(.14,.41,intensity);
    col=mix(mauve,dye*vec3(.955,.701,.912)+vec3(.034,.022,.072),warm);
    col*=1.-.095*smoothstep(.5,.95,intensity);
    col+=vec3(.007,.022,.038)*(1.-warm);
    float tip=smoothstep(.14,.8,h);
    float facing=smoothstep(-.67,.72,l);
    float diffuse=beam*(.32+.68*lightThrough)*(.35+.65*facing);
    float thin=smoothstep(.08,.61,intensity)*(.52+.48*tip);
    vec3 skylit=col*vec3(.743,.762,.904)+vec3(.016,.012,.031);
    vec3 golden=col*vec3(1.275,1.067,.957)+vec3(.085,.041,.012);
    col=mix(skylit,golden,diffuse);
    col+=vec3(.095,.069,.039)*thin*beam*(.35+facing);
    col*=mix(vec3(1.),vec3(.932,.901,.941),smoothstep(.35,.98,intensity));
    col*=1.-.28*layer;
    col=mix(vec3(.106,.065,.088),col,.19+.81*smoothstep(.087,.538,h+.065*lightThrough));
    float edge=pow(rim,2.9)*tip;
    col+=vec3(1.,.75,.42)*edge*facing*(.12+.29*lit);
    col+=.09*vec3(1.,.71,.49)*pow(max(0.,dot(n,normalize(edgeDirection+vec3(0.,0.,.92)))),14.)*h*beam;

    // Light through a single layer of tissue. The depth pass attenuates
    // overlaps, while the pigment and fine ribs vary the optical thickness.
    float across=.5-.5*cos(3.141593*st.x);
    float margin=1.-smoothstep(.002,.085,min(across,1.-across));
    float lip=smoothstep(.64,.995,h);
    float fringe=max(.91*lip,margin*.86)*smoothstep(.34,.82,h);
    // In the turn of the forward petal the lip narrows into a short
    // crescent. The edges lose thickness faster there than at the tip.
    float taper=smoothstep(.57,.776,h)*(1.-smoothstep(.775,.924,h));
    float lipWidth=.005+.056*taper;
    float crescent=(1.-smoothstep(.004,lipWidth,across))*taper;
    crescent*=1.-smoothstep(.1,.35,abs(id-1.)+abs(variety));
    fringe=max(fringe,crescent);
    float vein=across+.018*sin(5.*h+id*1.7)+.009*sin(10.*across+2.*h);
    float ribs=.58+.24*sin(86.*vein+id)+.18*sin(143.*vein-3.*h);
    float tissue=mix(1.45,.28,fringe)*mix(1.35,.74,thin)+.17*ribs;
    float path=max(.34,abs(dot(n,incident)));
    vec3 transmittance=exp(-vec3(.71,1.72,1.21)*tissue/path);
    float available=(.34+.66*beam)*(.22+.78*lightThrough);
    float scatter=tip*(.058+.29*fringe)*available*(.69+.31*facing)*(1.-.48*layer);
    scatter+=crescent*(.385+.335*beam)*(.63+.37*lightThrough);
    col+=(1.-col)*transmittance*scatter*vec3(1.,.78,.84);
  }else{
    float lines=.03*sin(155.*x+v*6.)+.025*cos(68.*x+v);
    float a=.193+.279*l+.132*rim+lines+.238*lit+.196*beam*max(0.,l);
    if(objectData.x<1.5) a*=.86-.67*smoothstep(.63,1.,v);
    else a+=.048*abs(x)+.045*smoothstep(.83,1.,abs(x))+.071*sin(id*32.);
    col=mix(vec3(.057,.069,.077),vec3(.154,.227,.194),smoothstep(.01,.57,a));
    col=mix(col,vec3(.603,.646,.426),smoothstep(.594,1.064,a));
    col+=vec3(.29,.243,.121)*pow(rim,3.)*lit*max(0.,l);
  }
  gl_FragColor=vec4(mix(col,vec3(.314,.55,.556),distanceTint),min(.91,distanceTint*13.));
}
`;
