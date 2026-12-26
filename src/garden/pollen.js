import {BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial} from 'three';
import {randomStream} from './landscape.js';

// A brush lifts a few grains off the petal rim. Opening the cup releases more.
export function pollen(brush=false) {
  const rnd=randomStream(407),geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(Array.from({length:3*(brush?12:34)},rnd),3));
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{age:{value:0},scale:{value:1},drift:{value:0},lift:{value:0}},
    vertexShader:`
      uniform float age,scale,drift,lift;
      varying float opacity;
      void main(){
        ${brush?`
        float t=max(0.,age-position.y*.13);
        vec3 p=(position-.5)*vec3(.51,.13,.14);
        p.x+=drift*(1.-exp(-2.4*t))+.22*t*(position.x-.5)+.045*sin(6.*position.y+t*4.);
        p.y+=t*(.35+position.z*.28+lift)-.19*t*t;
        p.z+=.26+t*.09;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=scale*(2.55+position.z*3.4);
        opacity=smoothstep(0.,.075,t)*(1.-smoothstep(.41,1.16,t))*.93;
        `:`
        float t=max(0.,age-.24-position.y*.58);
        vec3 p=(position-.5)*vec3(.52,.22,.52);
        p.x+=drift*t+t*(position.x-.44)*.47+.065*sin(t*4.+position.z*6.28);
        p.y+=t*(.52+position.z*.29)-.14*t*t;
        p.z+=t*(position.y-.32)*.45;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=scale*(1.8+position.z*3.);
        opacity=smoothstep(0.,.3,t)*(1.-smoothstep(.75,2.62,t))*.88;
        `}
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        float edge=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.865,.544,(1.-smoothstep(.17,.5,edge))*opacity);
      }`
  });
  const cloud=new Points(geo,material);
  cloud.frustumCulled=false;
  cloud.visible=false;
  let release=-10;
  return {cloud,
    clear(){release=-10;cloud.visible=false},
    start(flower,seconds,dpi,force){
      const {mesh,size}=flower;
      const u=mesh.material.uniforms;
      cloud.position.copy(mesh.position);
      cloud.position.x+=size*(u.slope.value*.83+u.wind.value.x*1.54);
      cloud.position.y+=size*(brush?.89:.8);
      if(brush){
        cloud.position.x-=size*u.neckLag.value*.83;
        cloud.position.y-=size*u.wind.value.x*(u.slope.value+.35*u.wind.value.x);
      }
      cloud.scale.setScalar(size);
      material.uniforms.scale.value=dpi;
      material.uniforms.drift.value=brush?Math.tanh(3*force.x)*.58:u.wind.value.x+.13;
      material.uniforms.lift.value=brush?-.27*force.y:0;
      release=seconds;
    },
    update(seconds){
      cloud.visible=seconds-release<(brush?1.3:3.5);
      material.uniforms.age.value=seconds-release;
    }
  };
}
