import {Mesh, PlaneGeometry, ShaderMaterial} from 'three';

// A distant layer drawn at the far plane, behind the opaque plants. The
// camera sees layer 1, the light's depth camera only sees layer 0.
export function sky(meadow,clouds,weather,pine){
  const panel=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    uniforms:{
      ...weather,meadow:{value:meadow},clouds:{value:clouds},
      origin:{value:meadow.offset},crop:{value:meadow.repeat},
      pine:{value:pine},aspect:{value:1}
    },
    depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){ st=uv; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader:skyShader
  }));
  panel.frustumCulled=false;
  panel.layers.set(1);
  panel.renderOrder=1;
  return panel;
}

const skyShader=`
uniform sampler2D meadow,clouds,pine;
uniform float aspect;
uniform vec2 origin,crop,sunUV;
uniform float lightTime,radiance;
varying vec2 st;
// Borrow the actual edge of the evergreen from the original film poster.
// A luminance key keeps the pinpricks of open sky between branches.
vec3 treeline(vec3 base){
  float phone=1.-step(.86,aspect);
  float y=1.-st.y;
  float d=1.-st.x;
  float start=mix(.108,.151,phone);
  float down=(y-start)/(.933-start);
  float breadth=mix(clamp(.44/aspect,.186,.297),.445,phone);
  float dx=(d/breadth)*209.+mix(6.,12.,phone);
  float py=460.+406.*down+.138*dx;
  if(dx<223. && py>420.){
    // Below the lowest clean bough, continue the silhouette into the field.
    float low=max(0.,py-864.);
    vec2 uv=vec2(max(1.,dx-low*.14),min(py,864.-low*.39));
    vec3 needle=textureLod(pine,vec2(uv.x/960.,1.-uv.y/1440.),.28).rgb;
    float matte=(1.-smoothstep(.24,.56,needle.g))*(1.-smoothstep(196.,218.,dx));
    matte*=smoothstep(422.,471.,py);
    float glint=smoothstep(.12,.47,needle.r);
    vec3 fir=mix(vec3(.073,.086,.091),vec3(.253,.204,.128),glint);
    fir+=vec3(.048,.042,.037)*smoothstep(.54,.98,down);
    base=mix(base,fir,matte*.946);
  }
  // Smaller, more distant trees rise from the other side of the frame.
  float sx=st.x/mix(.245,.36,phone);
  float sy=(y-mix(.694,.705,phone))/.304;
  if(sx<1. && sy>0.){
    vec2 uv=vec2(950.-sx*245.,771.+sy*268.);
    vec3 needles=textureLod(pine,vec2(uv.x/960.,1.-uv.y/1440.),1.15).rgb;
    float mask=(1.-smoothstep(.215,.574,needles.g))*(1.-smoothstep(.86,1.,sx));
    mask*=smoothstep(.025,.193,sy)*smoothstep(.72,.90,y);
    base=mix(base,needles*vec3(.48,.51,.5)+vec3(.043,.085,.104),mask*.96);
  }
  return base;
}
void main(){
  vec2 uv=origin+st*crop;
  vec2 beam=(st-sunUV)*crop*vec2(1.7778,1.);
  float d2=dot(beam,beam);
  float height=uv.y;
  // Keep a little of the worn paper along the upper edge. Only defocus
  // the distant trees and meadow. Their silhouettes stay behind the stems.
  float high=smoothstep(.81,1.,st.y);
  vec2 paper=uv+vec2(0.,.016*high);
  float nearHorizon=1.-smoothstep(.21,.43,height);
  float field=1.-smoothstep(.115,.143,height);
  vec3 base=textureLod(meadow,paper,.45+nearHorizon*(2.44+.27*field)).rgb;
  float air=smoothstep(.255,.527,base.g)*smoothstep(.12,.205,height);
  // A moving bank of thin clouds. Its highlights act as a light mask, so
  // the warm orange of the late-afternoon plate stays out of the blue ink.
  float t=lightTime;
  vec2 slip=vec2(.014*sin(.111*t)+.004*sin(.221*t),.005*sin(.13*t));
  vec2 layer=uv-slip*smoothstep(.27,.53,height);
  vec3 cloud=textureLod(clouds,layer,1.36).rgb;
  float value=dot(cloud,vec3(.25,.63,.12));
  float wisps=smoothstep(.015,.40,cloud.r-cloud.b);
  float low=1.-smoothstep(.245,.515,height);
  float halo=exp(-d2*11.5);
  float edge=smoothstep(.54,.992,value);
  float litCloud=wisps*edge*(1.-low*.94);
  float cover=(.48+.52*radiance);
  // Prussian-blue shade gives way to sea glass and a pale celadon wash.
  // Darker cloud undersides break up broad expanses of unlit sky.
  vec3 blue=mix(vec3(.045,.329,.469),vec3(.337,.721,.736),smoothstep(.13,.72,value));
  // Shift the brightest clouds gradually from mint to warm ivory.
  float haze=smoothstep(.36,.83,value)*low;
  blue+=vec3(.110,.079,.032)*haze;
  vec3 sky=mix(base,blue,.68);
  sky+=vec3(.101,.101,.067)*high;
  sky+=vec3(.038,.023,-.009)*smoothstep(.08,.33,base.r-base.b);
  // Keep the horizon cool under the clouds. The brightest side catches
  // reflected sunlight just behind the trees and the red flower.
  sky+=vec3(.139,.075,-.007)*haze*exp(-beam.x*beam.x*6.);
  sky+=vec3(-.075,-.056,.017)*smoothstep(.48,.78,uv.x)*low;
  sky*=mix(vec3(.925,.959,1.),vec3(1.012,1.015,1.),radiance);
  sky=mix(sky,vec3(.988,.883,.633),litCloud*(.37+.24*halo)*cover);
  // Diffuse glow through cloud. No solid solar disc.
  sky=mix(sky,vec3(.987,.935,.778),halo*(.14+.32*edge)*cover);
  // On tall screens the upper sky fills half the page, so daylight reaches it
  // too, a little more on the open side away from the words.
  float upper=(1.-step(.86,aspect))*smoothstep(.40,.80,st.y);
  sky=mix(sky,sky*1.26+vec3(.045,.05,.04),upper*mix(.42,1.,smoothstep(.38,.85,st.x)));
  // Aerial perspective lifts the darkest trees into a cool mist, while
  // the lower band of flowers retains its purple and mossy green shadows.
  vec3 ground=base*vec3(.949,.871,1.067);
  ground=mix(ground,vec3(.326,.562,.58),.24-.16*field);
  ground+=vec3(.133,.111,.047)*exp(-beam.x*beam.x*9.)*cover*(1.-.68*field);
  vec3 ink=mix(ground,sky,air);
  ink=mix(ink,ink*vec3(.778,.815,.883)+vec3(.015,.014,.032),smoothstep(.35,.96,st.x)*(1.-.75*upper));
  ink=treeline(ink);
  gl_FragColor=vec4(ink,1.);
}`;
