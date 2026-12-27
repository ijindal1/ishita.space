// Final ink pass in display space. Screen angles and the weave remain fixed to
// the page while the three-dimensional surfaces move underneath them.
export const printShader=`
uniform sampler2D sceneMap;
uniform vec2 size;
uniform float scalePrint;
uniform vec2 sunUV;
uniform float radiance, lightTime;
varying vec2 st;
float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
 vec2 p=gl_FragCoord.xy/scalePrint;
 float tooth=hash(gl_FragCoord.xy);
 float lint=hash(gl_FragCoord.yx+33.);
 float press=noise(p*.011);
 float wear=noise(p*.056);
 vec2 uv=st+((vec2(tooth,lint)-.5)*1.095+vec2(wear-.5,press-.5)*1.85)*scalePrint/size;
 // CoC stored in alpha. Keep the leading flower in focus and soften the
 // nearer and farther clusters before applying the film texture.
 vec4 focal=texture2D(sceneMap,uv);
 vec3 ink=focal.rgb;
 vec2 radius=(.76+focal.a*2.69)*scalePrint/size;
 float total=1.;
 for(int j=0;j<10;j++){
   float a=float(j)*2.39996;
   vec2 offset=radius*sqrt((float(j)+.5)*.1)*vec2(cos(a),sin(a));
   vec4 sampleInk=texture2D(sceneMap,uv+offset);
   float w=1.-.985*smoothstep(.02,.5,focal.a-sampleInk.a);
   ink+=w*sampleInk.rgb;total+=w;
 }
 ink/=total;
 // Sky and meadow are the furthest layer, marked by alpha one. Foreground
 // blooms shade the sun naturally when wind carries them into the opening.
 vec2 delta=(st-sunUV)*vec2(size.x/size.y,1.);
 float dist=length(delta);
 float behind=smoothstep(.935,1.,focal.a);
 float phone=1.-smoothstep(.6,1.3,size.x/size.y);
 float sunfall=exp(-(4.4+1.25*phone)*dist);
 float sky=smoothstep(.13,.28,st.y);
 float field=1.-smoothstep(.097,.159,st.y);
 float front=.5+.5*cos(st.x*11.8+lightTime*.259+2.6*sin(st.y*35.+st.x*7.));
 float grazing=.42*front+.58*radiance;
 // The low sun catches a few bands of the distant field.
 vec3 meadow=ink*(.74+.49*grazing)+vec3(.16,.085,.038)*grazing*smoothstep(.22,.51,ink.r);
 ink=mix(ink,meadow,behind*field);
 // Measure the actual gap left by the swaying flowers. A covered sun
 // no longer leaks a bright patch onto the face of the nearest bloom.
 float lod=log2(size.y);
 vec4 opening=textureLod(sceneMap,sunUV,max(0.,lod-5.));
 float openSky=smoothstep(.06,.94,opening.a);
 float spill=openSky*radiance*(1.-phone*.21);
 ink+=vec3(.96,.92,.63)*spill*(.066*exp(-5.3*dist)+.064*exp(-dist*dist*58.))*mix(.54,1.,behind);
 // A warm trace of halation on both sides of high-contrast petal edges.
 vec3 nearFilm=textureLod(sceneMap,st,max(1.,lod-7.3)).rgb;
 vec3 farFilm=textureLod(sceneMap,st,max(1.,lod-5.3)).rgb;
 ink=mix(ink,nearFilm,.118);
 vec3 halation=max(vec3(0.),.69*nearFilm+.31*farFilm-ink);
 ink+=vec3(.278,.154,.117)*halation*(.30+sunfall*spill*1.45);
 ink+=max(vec3(0.),farFilm-.62)*vec3(.099,.051,.025);
 // Roll off the brightest sunlit areas to retain detail on the film.
 vec3 over=max(vec3(0.),ink-.85);
 ink=min(ink,vec3(.85))+.15*(1.-exp(-over/.15));
 float grain=sin(1.04*(p.x-p.y)+wear*1.8+press*5.)*.066+
    sin(.75*p.x+1.1*p.y+press*4.-wear)*.047;
 float val=dot(ink,vec3(.28,.6,.12));
 float weight=smoothstep(.09,.42,val);
 float density=.18+.82*smoothstep(.095,.32,1.-st.y+.14*press);
 float halo=exp(-5.*dist)*sky*spill*behind;
 float dust=step(.999-.18*halo,tooth)*smoothstep(.38,.85,press+.19*lint);
 ink+=vec3(1.,.64,.16)*dust*.174*weight;
 ink+=(grain*density*.46+(.05+.077*density)*(tooth-.5)+.04*(lint-.5))*(.29+.695*weight)*(1.-.73*smoothstep(.72,.96,val));
 // Dry ink at the paper edge and sparse ochre showing through the sky.
 // Keep the texture in screen space with the rest of the printed weave.
 if(behind>.01 && sky>.0){
   vec2 paper=st*vec2(size.x/size.y,1.);
   float wash=noise(paper*vec2(10.,7.)+press*.14);
   float brush=noise(paper*vec2(85.,11.)+wash*.65);
   float bristle=noise(paper*vec2(340.,23.));
   float rim=1.-smoothstep(.008,.195,(1.-st.y)+.07*(wash-.5));
   float broken=smoothstep(.39,.78,.45*brush+.21*bristle+.22*wear+.12*lint);
   float patina=.6*rim*broken+.14*rim*wash;
   float flecks=smoothstep(.61,.87,.5*wash+.24*press+.26*tooth);
   float gilt=flecks*.44*smoothstep(.62,.99,st.x)*smoothstep(.41,.75,st.y);
   ink=mix(ink,vec3(.718,.823,.684),patina*behind*.46);
   ink+=vec3(.29,.128,-.064)*gilt*behind;
   ink+=vec3(.051,.034,.026)*(wash-.5)*behind*sky;
 }
 ink+=.039*(press-.5)+.046*(wear-.5);
 ink+=.028*vec3(lint-.5,tooth-.5,.5-lint);
 // Let the flower beds fall away in shadow, preserving the lit petal rims.
 float shade=smoothstep(.24,.88,st.x)*smoothstep(.37,.86,length(st-.43));
 ink*=1.021-.285*dot(st-.5,st-.5)-.12*shade;
 ink=mix(ink,ink*vec3(.60,.60,.72)+vec3(.022,.009,.018),1.-smoothstep(-.03,.24,st.y));
 gl_FragColor=vec4(ink,1.);
}
`;
