// Each profile describes the receptacle and a series of horizontal sections
// measured on its own specimen. Columns are height in the atlas, outer edges,
// and the two seams where the near tepal crosses its neighbours (in pixels).
const mauve = [
  [590,317,339,362,387],[579,293,330,374,407],[561,220,308,414,470],
  [533,165,273,458,508],[477,121,224,509,555],[406,81,181,549,590],
  [342,54,154,564,607],[286,32,155,565,616],[240,20,168,555,601],
  [191,10,192,546,611],[143,11,228,533,622],[111,17,244,521,615],
  [82,19,274,505,605],[52,43,298,484,567],[39,139,311,468,519],
  [13,289,322,452,493]
];
const vermilion = [
  [581,874,894,938,973],[566,813,876,932,1008],[546,782,846,930,1050],
  [498,730,794,931,1102],[415,679,759,948,1148],[347,666,743,966,1169],
  [289,654,734,1039,1191],[249,631,723,1006,1204],[215,628,720,985,1224],
  [171,639,717,976,1253],[127,665,720,976,1242],[100,712,735,971,1190],
  [71,799,883,955,1181],[50,888,918,936,1151],[17,1002,1024,1040,1128]
];
const raspberry = [
  [1239,244,266,328,351],[1225,220,272,336,368],[1196,169,275,337,421],
  [1139,111,272,341,481],[1085,82,281,353,504],[1004,58,310,349,528],
  [951,46,315,370,533],[912,51,315,407,527],[864,72,296,440,506],
  [811,82,270,474,499],[770,91,258,473,504],[738,112,251,484,499],
  [699,135,233,455,501],[660,154,211,419,498],[624,170,208,414,495]
];
const blush = [
  [1238,815,865,921,948],[1216,795,845,941,983],[1184,741,819,950,1058],
  [1129,669,807,946,1129],[1080,641,793,946,1148],[1002,623,783,948,1166],
  [917,620,751,970,1189],[852,618,720,1021,1236],[809,620,728,1105,1223],
  [749,643,751,1087,1217],[695,673,799,1057,1175],[649,746,823,1001,1135],
  [621,783,832,976,1051]
];

const striped = [
  [614,292,314,366,379],[595,209,276,407,449],[547,129,232,462,524],
  [483,92,202,490,567],[405,55,181,520,595],[307,31,183,547,619],
  [237,11,205,554,626],[179,2,256,550,617],[138,14,284,546,612],
  [98,37,255,519,605],[60,59,293,483,581],[38,78,323,456,511],[10,303,350,420,454]
];
const apricot = [
  [615,866,900,961,987],[579,772,896,990,1076],[529,725,883,1023,1128],
  [422,689,854,1111,1167],[329,689,844,1143,1176],[245,706,855,1134,1161],
  [128,741,918,1096,1124],[71,790,1007,1067,1112],[35,814,983,1032,1067],
  [3,967,989,1023,1045]
];
const claret = [
  [1253,205,250,352,378],[1232,102,200,412,466],[1181,53,136,469,535],
  [1101,23,80,514,578],[990,2,53,540,592],[899,6,65,533,587],
  [826,32,108,503,581],[738,56,227,458,558],[690,108,304,408,544],
  [651,167,279,411,491],[628,186,314,390,429]
];
const rose = [
  [1253,829,903,970,1001],[1234,741,953,1012,1109],[1160,657,984,1081,1172],
  [1076,626,1001,1140,1221],[980,599,973,1193,1252],[900,596,919,1110,1249],
  [840,596,899,1086,1251],[768,611,771,1055,1251],[721,644,704,1016,1211],
  [686,733,810,1091,1204],[651,763,873,1034,1140],[623,879,910,971,1039]
];
const cultivars = {
  7: [mauve,354,1.035,1],32:[vermilion,919,.992,1],13:[striped,339,1.015,1],
  21:[claret,293,.965,-1],57:[rose,939,1.017,-1],67:[raspberry,294,1.02,1],
  33:[apricot,931,1.031,-1],68:[blush,889,.943,1]
};
export const atlasFor=seed=>[7,32,67,68].includes(seed)?0:1;

const {sqrt,min,max,sin,cos,PI}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));

function sectionAt(rows,y){
  let i=0;
  while(i<rows.length-2 && rows[i+1][0]>y)i++;
  const before=rows[max(0,i-1)],a=rows[i],b=rows[i+1],after=rows[min(rows.length-1,i+2)];
  const along=a[0]-b[0],t=(a[0]-y)/along;
  return [1,2,3,4].map(k=>{
    const da=(b[k]-before[k])*along/(before[0]-b[0]);
    const db=(after[k]-a[k])*along/(a[0]-after[0]);
    return a[k]+t*(da+t*(3*(b[k]-a[k])-2*da-db+t*(da+db-2*(b[k]-a[k]))));
  });
}

// Grow from the original attachment point. Each tepal has its own
// curvature and a rolled lip, in coordinates fixed to the surface.
function rise(a,b,v){
  const t=clamp((v-a)/(b-a),0,1);
  return t*t*(3-2*t);
}
function curl(seed,k,s,v,x){
  const phase=seed*.673+2.4*k;
  const edge=rise(.63,.995,v);
  const upper=rise(.38,.94,v);
  const pleat=sin(10*s+phase+1.6*v)+.42*sin(18*s+phase*2-v);
  const roll=rise(.68,.91,v);
  // The far pink bloom has a tightly nested crown. Its three overlapping
  // tips bend along the shared curve so the narrow folds stay attached.
  if(seed===57){
    return [.018*upper*sin(5*x+v),edge*(.021*sin(11*x+.35)+.015*cos(19*x+v)),
      .016*upper*pleat];
  }
  const side=2*s-1;
  let dx=.016*upper*sin(3.8*v+phase);
  let dy=edge*(.013*pleat+.019*side*cos(phase));
  let dz=.024*upper*pleat+.018*side*roll;
  if(seed===7){
    // The backlit shoulder tips out, the front lip curls forward, and
    // the far tepal turns away. Leave the overlaps intact below the rim.
    if(k===0){
      dx-=roll*(.008+.084*s*s);
      dy+=roll*(.032-.009*s+.018*sin(8*s-.55));
      dz-=.056*roll*s;
    }else if(k===1){
      // Retain width at the rounded crown when the sides fold in.
      dx+=upper*(.041*(1-s)-.039*s*s)+edge*(.006+.047*side);
      dy=.28*dy+edge*(.013+.014*sin(PI*s)-.021*s+.005*cos(8*s+.85));
      dz+=.046*roll*(1-s);
    }else if(k===2){
      dx+=.059*roll*(1-s)-.009*upper*s;
      dy=.43*dy-roll*(.039-.026*s+.006*sin(7*s));
      dz-=.058*upper;
    }
  }else{
    dx+=.019*roll*sin(phase)*side;
    dy+=roll*(.032*cos(phase)+.012*sin(7*s+phase));
    dz+=.026*roll*cos(phase);
  }
  return [dx,dy,dz];
}

export function corolla(surface,seed,resolution){
  const [profile,base,aspect,hand]=cultivars[seed];
  const root=profile[0][0],height=root-profile.at(-1)[0];
  const squash=profile===raspberry?.36:.468;
  const refHeight=height-9;
  // Loft the three visible shells around elliptical cross sections. Fold
  // the outer edges back into the cup. Extend their buried flanks underneath
  // the front petal so the natural overlap remains when the hinges rotate.
  for(let k=0;k<3;k++){
    const hinge=[-1.09,.054,1.125][k]*hand;
    const w=k===1?resolution:Math.round(resolution*.71);
    surface(w,resolution,0,k,hinge,(u,t)=>{
      // The outer petals stop at their own tips. Above them, the atlas
      // contains the crest of a different petal inside the same rectangle.
      const limit=profile===mauve?[.899,1,.958][k]:1;
      const v=(.5-.5*cos(PI*t))*limit,y=root-v*height;
      const [left,a,b,right]=sectionAt(profile,y);
      const l=min(a,b-2),r=max(b,a+2);
      const flank=sin(PI*v)*min((r-l)*.33,82);
      const start=[left,l,r-flank][k],end=[l+flank,r,right][k];
      const s=.5-.5*cos(PI*u),px=start+(end-start)*s;
      const center=(left+right)/2;
      const wx=(px-center)/max(1,(right-left)/2);
      const radial=sqrt(max(0,1-wx*wx));
      const fullness=sqrt(v*(2-v))*(1-.175*v**4);
      const buried=k===0?max(0,px-l):k===2?max(0,r-px):0;
      const fold=.034*sin(s*PI*2+v+hinge)+.009*cos(16*s+v*2);
      const z=fullness*(squash*radial+(k===1?.047:-.025)
        +fold*sin(PI*s)-buried*.00103)+.012;
      let texX=px+(k===2?1:-1)*buried*1.45;
      if(profile===mauve){
        if(k===0&&y<128)texX=min(texX,224);
        if(k===2&&y<92)texX=max(texX,548);
        if(k===1&&y<90)texX=clamp(texX,271,500);
      }
      const tip=profile===mauve && k===0 ? 33*clamp((px-179)/70,0,1)**2*clamp((137-y)/56,0,1):0;
      const x=hand*(px-base)*aspect/refHeight;
      const [dx,dy,dz]=curl(seed,k,s,v,x);
      return [x+hand*dx,v*height/refHeight+dy,z+dz,
        clamp(texX,left,right)/1254,1-(y-tip)/1254];
    });
  }
  // The back ring comes into view in the gaps as each flower opens.
  for(let k=0;k<3;k++){
    const azimuth=PI+hand*(k-1)*.987;
    const rim=[.741,.79,.724][k];
    surface(22,24,0,k+3,azimuth,(u,v)=>{
      const arc=(2*u-1)*.78,theta=azimuth+arc;
      const h=v*(rim-.158*arc*arc+.022*sin(u*10+k));
      const radius=squash*sqrt(h*(2.-h))*(.836+.06*sin(5*u+v));
      const y=root-h*height;
      const [left,,,right]=sectionAt(profile,y);
      return [sin(theta)*radius,h,cos(theta)*radius,
        (left+(right-left)*(.18+.64*u))/1254,1-y/1254];
    });
  }
}
