import {Mesh, PlaneGeometry, ShaderMaterial} from 'three';

// A distant layer drawn at the far plane, behind the opaque plants. The
// camera sees layer 1, the light's depth camera only sees layer 0.
export function sky(meadow,clouds,weather){
  const panel=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    uniforms:{
      ...weather,meadow:{value:meadow},clouds:{value:clouds},
      origin:{value:meadow.offset},crop:{value:meadow.repeat}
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
uniform sampler2D meadow,clouds;
uniform vec2 origin,crop,sunUV;
uniform float lightTime,radiance;
varying vec2 st;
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
  // Aerial perspective lifts the darkest trees into a cool mist, while
  // the lower band of flowers retains its purple and mossy green shadows.
  vec3 ground=base*vec3(.949,.871,1.067);
  ground=mix(ground,vec3(.326,.562,.58),.24-.16*field);
  ground+=vec3(.133,.111,.047)*exp(-beam.x*beam.x*9.)*cover*(1.-.68*field);
  vec3 ink=mix(ground,sky,air);
  gl_FragColor=vec4(ink,1.);
}`;
