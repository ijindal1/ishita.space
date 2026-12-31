import {DepthTexture, Matrix4, OrthographicCamera, WebGLRenderTarget, Vector2, Vector3} from 'three';

export function randomStream(seed) {
  return () => ((seed = Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}

// Project the bright opening in the sky back through the viewing lens.
// This keeps the shadows aligned with the visible source on every crop.
export function sunlight(){
  const sun=new OrthographicCamera(-7,7,4.6,-4.6,.2,26);
  const focus=new Vector3(0,0,-5);
  const map=new WebGLRenderTarget(1024,1024);
  map.depthTexture=new DepthTexture(1024,1024);
  const weather={
    sunUV:{value:new Vector2()},source:{value:new Vector3()},
    lightTime:{value:0},radiance:{value:1}
  };
  const light={
    ...weather,
    sunMatrix:{value:new Matrix4()},sunDepth:{value:null},lightPass:{value:false}
  };

  function update(camera,sky,t){
    const uv=weather.sunUV.value;
    uv.set(.322,.568).sub(sky.offset).divide(sky.repeat);
    const source=weather.source.value;
    source.set(uv.x*2-1,uv.y*2-1,.5).unproject(camera).sub(camera.position).normalize();
    sun.position.copy(focus).addScaledVector(source,14);
    sun.lookAt(focus);
    sun.updateMatrixWorld();
    light.sunMatrix.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
    weather.lightTime.value=t;
    // Long breaks in the clouds, which never take the daylight down too far.
    // Pause and reduced motion freeze this clock.
    const opening=.58*Math.cos(.302*t-.42)+.28*Math.sin(.467*t+.44)+.14*Math.cos(.147*t);
    weather.radiance.value=.82+.18*opening;
  }

  function cast(renderer,world){
    light.sunDepth.value=null;
    light.lightPass.value=true;
    renderer.setRenderTarget(map);
    renderer.render(world,sun);
    light.lightPass.value=false;
    light.sunDepth.value=map.depthTexture;
  }
  return {light,weather,update,cast};
}
