const {sin, cos, max, min, hypot, exp, tanh} = Math;

// In still air, distant tulips and the heavy bloom catch different parts of
// a long, uneven swell. Wind is expressed in units of each flower's height.
export function drift(seconds, x, seed, h) {
  const size = max(0, min(1, (h - .1) / .34));
  const phase = seed * 2.399963;
  const t = seconds - 2.75*x - .36*size - .19*sin(phase);
  const gust = .53 + .30*sin(.403*t+.68) + .17*cos(.163*t+.2);
  const strength = .115 + .884*gust*gust;
  const wave = .94*t + .54*sin(.47*t) + .27*sin(.29*t-x);
  const eddy = (1.86-.38*size)*t + phase + .44*sin(.77*t+phase);
  const flutter = sin(eddy)*(1-.48*size);
  const windX = strength*(.035*sin(wave) + .018*sin(.627*t-.78) + .01*flutter);
  const windLeaf = strength*(.047*sin(wave+.57)+.033*flutter+.017*sin(2.19*eddy-.23));
  const windZ = strength*(.033*cos(wave-.31)+.023*cos(eddy*.67));
  const breath = .055+.039*sin(.54*t+phase+.32*sin(.31*t))+.016*strength*sin(wave-.62);
  return [windX,windLeaf,windZ,breath];
}

// Leave a short pulse of air along the path of a moving hand. Distance is
// measured in screen heights. Equal spacing keeps input rates comparable.
const spacing=.009, lifetime=1.75, limit=272;
export class Breeze {
  constructor(){this.reset()}
  reset(){this.trail=[];this.lift()}
  lift(){this.last=null;this.remainder=0}
  move(x,y,now,seconds){
    const prev=this.last;
    this.last={x,y,now};
    if(!prev || now-prev.now>.18){this.remainder=0;return}
    const dx=x-prev.x,dy=y-prev.y;
    const length=hypot(dx,dy);
    if(!length)return;
    const speed=length/max(.001,now-prev.now);
    const energy=spacing*(1-exp(-speed*5.4));
    let along=spacing-this.remainder;
    for(;along<=length;along+=spacing){
      const u=along/length;
      this.trail.push({x:prev.x+dx*u,y:prev.y+dy*u,born:seconds,energy,vx:dx/length,vy:dy/length});
    }
    this.remainder=length+spacing-along;
    if(this.trail.length>limit)this.trail.splice(0,this.trail.length-limit);
  }
  advance(seconds){
    let n=0;
    while(n<this.trail.length && seconds-this.trail[n].born>lifetime)n++;
    if(n)this.trail.splice(0,n);
  }
  strength(x,y,h,seconds){
    // Each pulse reaches nearby petals first and drifts downwind. A curve
    // or a reversal creates a new gust while the previous one dies away.
    const radius=.098+.30*h;
    const falloff=1/(2*radius*radius);
    let across=0,vertical=0;
    for(const p of this.trail){
      const dx=x-p.x,dy=y-p.y;
      const d2=dx*dx+dy*dy;
      if(d2>1.1)continue;
      const distance=Math.sqrt(d2);
      const delay=max(0,distance-.35*h)*(.46-.17*(dx*p.vx+dy*p.vy)/max(.001,distance));
      const age=seconds-p.born-delay;
      if(age<=0 || age>1.08)continue;
      const pulse=age/.11;
      const weight=.95*exp(-d2*falloff)+.05*exp(-d2*2.1);
      const push=p.energy*weight*pulse*exp(1-pulse);
      across+=push*p.vx;
      vertical+=push*p.vy;
    }
    return {x:tanh(across*8.4),y:tanh(vertical*8.4)};
  }
}

// Leaves respond before the stems. Larger heads carry on moving after the
// gust fades. Small integration steps keep damping consistent on slow frames.
export function stemState(seed,h){
  const weight=min(1,h*2);
  return {bend:0,velocity:0,leaf:0,nod:0,phase:seed*2.399963,
          frequency:11.6-3.05*weight+.45*sin(seed),gain:.143-.032*weight};
}
export function sway(plant,force,time,dt){
  if(dt<=0)return;
  const {phase,frequency:w,gain}=plant;
  const gust=force.x+.19*force.y*cos(phase);
  const load=gain*gust*(.96+.06*sin(phase+time*2));
  const damping=1.14*w;
  const steps=Math.ceil(dt*100),step=dt/steps;
  for(let i=0;i<steps;i++){
    plant.velocity+=((load-plant.bend)*w*w-damping*plant.velocity)*step;
    plant.bend+=plant.velocity*step;
  }
  const flutter=.15*gust*(.78+.22*sin(phase+time*6.1));
  plant.leaf+=(flutter-plant.leaf)*(1-exp(-dt*13));
  const nod=.076*force.y+.018*cos(phase)*force.x;
  plant.nod+=(nod-plant.nod)*(1-exp(-dt*8));
}
