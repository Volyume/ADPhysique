const TH={dark:{bg:'#262623',amber:'#F5A623',red:'#E5484D',exp:.86,rim:1,env:.32,sh:.42},light:{bg:'#F4F5F5',amber:'#B06F00',red:'#E5484D',exp:.80,rim:.25,env:.42,sh:.30}};
import * as THREE from 'three';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), Q=()=>new THREE.Quaternion(), D=Math.PI/180;
const W=864,H=864,FPS=30;
const C={bg:'#1B1B19',ink:'#EAE6DD',muted:'#ADA89C',amber:'#F5A623',err:'#E8888F',raised:'#30302C',line:'#45453F'};
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*t*(t*(6*t-15)+10)};
const bin=async(u,T)=>new T(await (await fetch(u)).arrayBuffer());

const ren=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
ren.setSize(W,H,false);ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;
ren.toneMapping=THREE.NeutralToneMapping;ren.toneMappingExposure=.82;
const scene=new THREE.Scene();scene.background=new THREE.Color(C.bg);
const pm=new THREE.PMREMGenerator(ren);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.30;
const cam=new THREE.PerspectiveCamera(26,W/H,1,200);
const key=new THREE.DirectionalLight('#fff3e0',2.5);key.position.set(9,24,16);key.target.position.set(0,8,0);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-10,right:10,top:12,bottom:-10,near:5,far:50});key.shadow.bias=-.0004;key.shadow.normalBias=.03;key.shadow.radius=5;
scene.add(key,key.target);
const rims=[];for(const [x,y,z,i,c] of [[-14,14,-12,2.6,'#ffffff'],[14,12,-13,2.0,'#fff3e4'],[-14,6,12,.55,'#dfe6ff']]){const l=new THREE.DirectionalLight(c,i);if(z<0)rims.push([l,i]);l.position.set(x,y,z);l.target.position.set(0,9,0);scene.add(l,l.target)}
const fc=document.createElement('canvas');fc.width=fc.height=1024;const floorMat=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(24,24),floorMat);floor.rotation.x=-Math.PI/2;floor.position.y=.01;scene.add(floor);
function contact(rects){const c=fc.getContext('2d');c.clearRect(0,0,1024,1024);const S=1024/24;for(const [bl,a] of [[26,.35],[9,.6]]){c.filter=`blur(${bl}px)`;c.fillStyle=`rgba(0,0,0,${a})`;for(const [X,Z,w,d] of rects){c.beginPath();c.roundRect((X-w/2+12)*S,(Z-d/2+12)*S,w*S,d*S,10);c.fill()}}floorMat.map=new THREE.CanvasTexture(fc);floorMat.needsUpdate=true}
// ---------- body ----------
const rig=await (await fetch('rig.json')).json(), B=rig.bones, bi=Object.fromEntries(B.map((b,i)=>[b.name,i]));
B.forEach(b=>{b.h=V(...b.head);b.t=V(...b.tail);b.R=Q();b.p=V(0,0,0)});
const uni={bad:{value:new Array(9).fill(0)},side:{value:window.SIDE||0},w:{value:new Array(17).fill(0)},act:{value:0},trap:{value:0},amb:{value:new THREE.Vector3()},red:{value:new THREE.Vector3()}};
async function skin(k,mat){
  const rest=await bin(k+'.pos',Float32Array),idx=await bin(k+'.idx',Uint32Array),jb=await bin(k+'.bi',Float32Array),jw=await bin(k+'.bw',Float32Array);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(rest.length),3));g.setAttribute('rest',new THREE.BufferAttribute(rest,3));
  g.setIndex(new THREE.BufferAttribute(idx,1));const m=new THREE.Mesh(g,mat);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m);
  return {rest,jb,jw,g,m};
}
const bodyMat=new THREE.MeshPhysicalMaterial({color:'#827c72',roughness:.6,metalness:0,sheen:.1,sheenColor:new THREE.Color('#fff')});
const MASK=`
float side(vec3 p){vec3 q=vec3(abs(p.x),p.y,p.z);vec3 A=vec3(1.86,6.28,.12),E=vec3(3.12,4.72,.22);vec3 d=E-A;float L=length(d);d/=L;float t=dot(q-A,d)/L;
 vec3 n=vec3(-d.y,d.x,0.);float o=dot(q-A,n);float w=(.74*pow(clamp(1.-t,0.,1.),.55)*smoothstep(-.18,.2,t)+.02);
 float zc=mix(.10,.24,t);return smoothstep(.045,-.045,abs(q.z-zc)-w)*smoothstep(-.12,-.02,t)*smoothstep(1.02,.94,t)*smoothstep(-.20,-.06,o+.0);}
float traps(vec3 p){vec3 q=vec3(abs(p.x),p.y,p.z);float t=clamp((q.x-.35)/1.5,0.,1.);float yl=mix(6.9,6.28,pow(t,.7));return smoothstep(.55,.25,abs(q.y-yl))*smoothstep(.3,.6,q.x)*smoothstep(1.95,1.6,q.x)*smoothstep(.75,.45,q.z);}

float bx(float a,float b,float s,float v){return smoothstep(a-s,a+s,v)*smoothstep(b+s,b-s,v);}
float sp(float t,float a,float w){return smoothstep(1.08,.90,pow(abs(2.*t-1.),2.8)+pow(abs(a)/w,2.8));}
float mB(int b,vec3 p){vec3 q=vec3(abs(p.x),p.y,p.z);
 if(b==0)return bx(1.75,3.75,.18,q.y)*smoothstep(1.35,1.1,q.x)*smoothstep(.0,-.2,q.z);           // lower back
 if(b==1)return smoothstep(.95,.70,length(q-vec3(1.48,-3.03,.35)));                                  // knees
 if(b==2)return smoothstep(.80,.58,length(q-vec3(3.89,3.92,.10)));                                   // elbows
 if(b==3)return smoothstep(.68,.48,length(q-vec3(5.24,2.62,2.12)));                                  // wrists
 if(b==4)return smoothstep(1.15,.85,length(q-vec3(2.15,5.85,.15)));                                  // shoulder joint
 if(b==5)return bx(6.62,7.6,.1,q.y)*smoothstep(1.25,1.05,q.x);                                       // neck
 if(b==6)return bx(3.3,5.9,.18,q.y)*smoothstep(1.75,1.45,q.x)*smoothstep(.0,-.2,q.z);                // upper back
 if(b==7)return smoothstep(1.25,.95,length((q-vec3(.95,.45,.2))*vec3(1.,.9,.8)));                    // hips
 return smoothstep(.95,.7,length(q-vec3(1.98,-7.3,.3)));}                                            // ankles
float mM(int m,vec3 p){vec3 q=vec3(abs(p.x),p.y,p.z);
 vec3 S=vec3(2.17,5.83,.21),E=vec3(3.89,3.92,.19),Wr=vec3(5.22,2.65,2.07);vec3 d=normalize(E-S);float ta=dot(q-S,d)/2.57;vec3 up=vec3(.743,.669,0.);float oa=dot(q-S,up);float za=q.z-.2;
 vec3 K=vec3(1.47,-3.03,.31),H=vec3(.99,.46,.26);float tl=(H.y-q.y)/3.49;vec2 ax=mix(H.xz,K.xz,clamp(tl,0.,1.));float lx=q.x-ax.x,lz=q.z-ax.y;
 float arm=smoothstep(2.05,2.35,q.x+max(0.,(4.6-q.y))*-.12);
 if(m==0){float r=pow(abs(q.x-1.03)/.97,2.3)+pow(abs(q.y-5.08-.10*(q.x-1.))/.70,2.3);return smoothstep(1.08,.92,r)*smoothstep(.22,.42,q.z);}
 if(m==1){float inn=mix(.95,.10,smoothstep(2.3,4.0,q.y));float w=bx(2.55,5.75,.12,q.y)*smoothstep(inn-.08,inn+.08,q.x)*smoothstep(2.12,1.98,q.x);return w*smoothstep(.12,-.06,q.z+(q.x-1.5)*.1);}
 if(m==2){float t=(.30-q.y)/3.35;return sp(t,lx-.08+.10*(t-.5),.98)*smoothstep(.02,.2,lz+.12*lx);}
 if(m==3){float t=(-.30-q.y)/2.75;return sp(t,lx-.02,.92)*smoothstep(-.10,-.28,lz);}
 if(m==4){float r=pow(abs(q.x-.98)/1.12,2.4)+pow(abs(q.y-.38)/1.22,2.4);return smoothstep(1.08,.92,r)*smoothstep(-.12,-.34,q.z)*smoothstep(.04,.1,q.x);}
 if(m==5){float t=(ta-.16)/.84;return sp(t,oa+.05,.86)*arm*smoothstep(.04,-.10,za+.18*oa);}
 if(m==6){float t=(ta-.26)/.74;return sp(t,oa,.72)*arm*smoothstep(.08,.22,za+.12*oa);}
 if(m==7){float w=bx(-.12,.62,.05,ta);float c=.62-.55*clamp(ta,0.,1.);return w*bx(.12,1.2,.05,za)*smoothstep(-.55,-.3,oa)*smoothstep(1.62,1.86,q.x)*smoothstep(.75*(1.-ta)+.08,.75*(1.-ta)-.06,max(0.,-oa));}
 if(m==8)return side(p);
 if(m==9){float w=bx(-.12,.62,.05,ta);return w*smoothstep(-.12,-.24,za)*smoothstep(-.5,-.28,oa)*smoothstep(1.55,1.8,q.x);}
 if(m==10){float t1=traps(p);float yl=6.75-.32*q.x;float bk=smoothstep(.1,-.1,q.z)*smoothstep(yl,yl-.16,q.y)*smoothstep(4.6+q.x*.75-.1,4.6+q.x*.75+.1,q.y)*smoothstep(1.75,1.55,q.x);return max(t1,bk);}
 if(m==11){float t=(-3.30-q.y)/2.55;float cx=mix(1.47,1.76,clamp((-3.03-q.y)/2.6,0.,1.));return sp(t,q.x-cx,.74)*smoothstep(.22,.02,q.z);}
 if(m==12){vec3 f=normalize(Wr-E);float t=dot(q-E,f)/2.63;float r=length(q-E-f*dot(q-E,f));return bx(.04,.74,.05,t)*smoothstep(.95,.8,r)*step(3.2,q.x);}
 if(m==13){float r=pow(q.x/.86,4.)+pow(abs(q.y-3.2)/1.18,4.);return smoothstep(1.08,.94,r)*smoothstep(.15,.4,q.z)*mix(1.,smoothstep(.015,.045,q.x),.5);}
 if(m==14){float t=(.05-q.y)/2.2;return sp(t,lx+.72,.55)*smoothstep(-.85,-.6,lz);}
 if(m==15){float t=(-3.35-q.y)/3.2;float cx=mix(1.72,1.95,clamp(t,0.,1.));return sp(t,q.x-cx,.36)*smoothstep(.2,.36,q.z);}
 return bx(6.62,7.38+.35*smoothstep(.45,0.,q.z),.08,q.y)*smoothstep(1.1,.95,q.x)*smoothstep(.16,.3,q.x);}
float shorts(vec3 p){float x=abs(p.x);return smoothstep(-1.52,-1.48,p.y)*smoothstep(2.12,2.08,p.y)*step(x,2.6);}
float vest(vec3 p){float x=abs(p.x),y=p.y;float xm=y<4.75?2.45:mix(1.98,1.46,smoothstep(4.75,5.9,y));float bk=smoothstep(.25,-.05,p.z);float ny=mix(5.35,6.05,bk)+pow(clamp(x/.98,0.,1.4),3.2)*mix(1.25,.75,bk);
 return smoothstep(1.9,1.94,y)*smoothstep(xm+.025,xm-.025,x)*smoothstep(ny+.03,ny-.03,y);}
float shoe(vec3 p){return smoothstep(-7.28,-7.32,p.y);}
`;
bodyMat.onBeforeCompile=s=>{Object.assign(s.uniforms,{uW:uni.w,uBad:uni.bad,uRed:uni.red,uSide:uni.side,uAmb:uni.amb});
 s.vertexShader='attribute vec3 rest;varying vec3 vR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=rest;');
 s.fragmentShader='varying vec3 vR;uniform float uW[17];uniform float uSide;uniform vec3 uRed;uniform float uBad[9];uniform vec3 uAmb;\n'+MASK+s.fragmentShader
 .replace('#include <color_fragment>',`#include <color_fragment>
  float mH=shorts(vR),mF=shoe(vR);
  float mV=vest(vR)*(1.-mH);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.072,.066),mV);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.014,.013),max(mH,mF));
  if(vR.y<-7.45)discard;`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.88,max(max(mH,mF),mV));')
 .replace('#include <dithering_fragment>',`#include <dithering_fragment>
  {float nv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);float base=max(dot(diffuseColor.rgb,vec3(.3333)),.004);
   float lit=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.3333))/base;float sd=mix(.84,1.,smoothstep(.05,.5,lit))*mix(.92,1.,smoothstep(.1,.6,nv));
   float sF=1.-step(.5,abs(uSide))*smoothstep(.02,-.02,uSide*vR.x);float mA=0.;for(int i=0;i<17;i++){if(uW[i]>.001)mA=max(mA,uW[i]*mM(i,vR)*((i==13||(abs(uSide)>1.5&&!(i==5||i==6||i==7||i==8||i==9||i==12)))?1.:sF));}gl_FragColor.rgb=mix(gl_FragColor.rgb,uAmb*sd,mA);float mR=0.;for(int i=0;i<9;i++){if(uBad[i]>.001)mR=max(mR,uBad[i]*mB(i,vR));}gl_FragColor.rgb=mix(gl_FragColor.rgb,uRed*sd,mR);for(int i=0;i<17;i++){if(uW[i]<-.001)gl_FragColor.rgb=mix(gl_FragColor.rgb,uRed*sd,-uW[i]*mM(i,vR));}}`);};
const eyeMat=new THREE.MeshStandardMaterial({color:'#8d867b',roughness:.5});eyeMat.onBeforeCompile=s=>{s.vertexShader='attribute vec3 rest;varying vec3 vR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=rest;');s.fragmentShader='varying vec3 vR;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat ir=length(vec2(abs(vR.x)-EX,vR.y-EY));diffuseColor.rgb=mix(vec3(.06,.056,.05),diffuseColor.rgb,smoothstep(.055,.07,ir));'.replace('EX',window.EYE[0]).replace('EY',window.EYE[1]))};
const body=await skin('body',bodyMat), eyes=await skin('eyes',eyeMat);
// weld map for smooth normals is not needed: the mesh is indexed. Clothing thickness is a small offset along rest normals.
{const r=body.rest;body.g.attributes.position.array.set(r);body.g.computeVertexNormals();body.rn=body.g.attributes.normal.array.slice();
 const n=r.length/3;body.th=new Float32Array(n);for(let i=0;i<n;i++){const x=Math.abs(r[3*i]),y=r[3*i+1];
  if(x<2.6&&y>-1.5&&y<2.1)body.th[i]=.045;else if(y<-7.3)body.th[i]=.07}}
const m3=new THREE.Matrix3(),mm=new THREE.Matrix4();
function applySkin(o){const n=o.rest.length/3,out=o.g.attributes.position.array,M=new Float32Array(B.length*12);
 B.forEach((b,i)=>{mm.makeRotationFromQuaternion(b.R);const e=mm.elements,h=b.h;const R=[e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]];
  for(let r=0;r<3;r++){M[i*12+r*4]=R[r*3];M[i*12+r*4+1]=R[r*3+1];M[i*12+r*4+2]=R[r*3+2];M[i*12+r*4+3]=b.p.getComponent(r)-(R[r*3]*h.x+R[r*3+1]*h.y+R[r*3+2]*h.z)}});
 for(let i=0;i<n;i++){let x=o.rest[3*i],y=o.rest[3*i+1],z=o.rest[3*i+2];if(o.th&&o.th[i]){const t=o.th[i];x+=o.rn[3*i]*t;y+=o.rn[3*i+1]*t;z+=o.rn[3*i+2]*t}
  let a=0,b=0,c=0;for(let k=0;k<4;k++){const w=o.jw[4*i+k];if(!w)continue;const q=o.jb[4*i+k]*12;a+=w*(M[q]*x+M[q+1]*y+M[q+2]*z+M[q+3]);b+=w*(M[q+4]*x+M[q+5]*y+M[q+6]*z+M[q+7]);c+=w*(M[q+8]*x+M[q+9]*y+M[q+10]*z+M[q+11])}
  out[3*i]=a;out[3*i+1]=b;out[3*i+2]=c}
 o.g.attributes.position.needsUpdate=true;o.g.computeVertexNormals();}
// ---------- helpers ----------
export const frame=(d,h)=>{const x=d.clone().normalize(),y=h.clone().addScaledVector(x,-h.dot(x)).normalize(),z=x.clone().cross(y);return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
const map=(d0,h0,d,h)=>frame(d,h).multiply(frame(d0,h0).invert());
export const rot=(ax,a)=>Q().setFromAxisAngle(ax.clone().normalize(),a*D);
const X=V(1,0,0),Y=V(0,1,0),Zv=V(0,0,1);
const joint=n=>B[bi[n]].h;
export const DIM={LUP:joint('upperarm01.L').distanceTo(joint('lowerarm01.L')),LF:joint('lowerarm01.L').distanceTo(joint('wrist.L')),LT:joint('upperleg02.L').distanceTo(joint('lowerleg01.L')),LS:joint('lowerleg01.L').distanceTo(joint('foot.L')),ANK:.71,GR:.90,GP:.30};
export const out={}; // solved joints of the last pose: out.L / out.R = {S,E,W,G,H,K,A}
const HIPC=V(0,.46,.26);
function ik(S,T,a,b,pole){const v=T.clone().sub(S),D0=Math.max(Math.abs(a-b)+.02,Math.min(v.length(),a+b-.015)),n=v.clone().normalize(),ca=(a*a+D0*D0-b*b)/(2*a*D0);const p=pole.clone().addScaledVector(n,-pole.dot(n)).normalize();
 return {J:S.clone().addScaledVector(n,ca*a).addScaledVector(p,Math.sqrt(Math.max(0,1-ca*ca))*a),end:S.clone().addScaledVector(n,D0),miss:v.length()-D0}}
// P: pelvis V, pitch deg (+ leans forward, -90 lies on the back), yaw, roll, spine deg, neck, head, clav {e,p}
// arm(S,s) -> {G grip point, f 'auto'|V finger direction, k V thumb direction, pole V elbow direction, curl 0..1.2, gp, gr}  (all for the given side; s=+1 is x>0, the figure's left)
// leg(H,s) -> {A ankle V, pole V knee direction, foot Quaternion}
export function pose(P){const loc={},abs={},off=rot(Y,P.yaw||0).multiply(rot(Zv,P.roll||0)).multiply(rot(X,P.pitch||0));
 const sp=(P.spine||0)/5,tw=(P.twist||0)/5,sd=(P.side||0)/5;for(const n of ['spine05','spine04','spine03','spine02','spine01'])loc[n]=rot(Y,tw).multiply(rot(Zv,sd)).multiply(rot(X,sp));
 loc.neck01=rot(X,P.neck||0);loc.head=rot(X,P.head||0);
 const cl=(e,p,s)=>rot(Zv,s*e).multiply(rot(Y,-s*p));for(const s of [1,-1]){const c=(P.clav&&P.clav[s>0?'L':'R'])||P.clav||{};loc[s>0?'clavicle.L':'clavicle.R']=cl(c.e||0,c.p||0,s)}
 out.miss=0;
 B.forEach(b=>{const Pn=b.parent<0?null:B[b.parent];
  if(Pn){b.p.copy(b.h).sub(Pn.h).applyQuaternion(Pn.R).add(Pn.p);b.R.copy(Pn.R)}else{b.R.copy(off);b.p.copy(b.h).sub(HIPC).applyQuaternion(off).add(P.pelvis)}
  if(loc[b.name])b.R.multiply(loc[b.name]);
  const sid=/\.[LR]$/.test(b.name)?b.name.slice(-2):'',s=sid==='.R'?-1:1,nm=sid?b.name.slice(0,-2):b.name;
  if(nm==='upperarm01')arm(b,s,sid,P,abs);else if(abs[b.name])b.R.copy(abs[b.name]);else if(nm==='upperleg02')leg(b,s,sid,P,abs);
  else if(/^finger[2-5]-/.test(nm))b.R.multiply(rot(abs['k'+s],-s*[0,62,78,50][nm.slice(-1)]*abs['c'+s]));
  else if(/^finger1-/.test(nm))b.R.multiply(rot(abs['k'+s],-s*[0,26,34,40][nm.slice(-1)]*abs['c'+s]));
 });}
function arm(b,s,sid,P,abs){const g=n=>B[bi[n+sid]],S0=g('upperarm01').h,E0=g('lowerarm01').h,W0=g('wrist').h,u0=E0.clone().sub(S0),f0=W0.clone().sub(E0),h0=u0.clone().cross(f0);
 const S=b.p.clone(),a=P.arm(S,s),k=a.k.clone().normalize();let f=a.f&&a.f!=='auto'?a.f.clone().normalize():null,W,r;
 const wr=ff=>{const kk=k.clone().addScaledVector(ff,-k.dot(ff)).normalize(),pm=ff.clone().cross(kk).multiplyScalar(s);return a.G.clone().addScaledVector(ff,-(a.gr??DIM.GR)).addScaledVector(pm,-(a.gp??DIM.GP))};
 if(!f){f=a.G.clone().sub(S).normalize();for(let i=0;i<8;i++){W=wr(f);r=ik(S,W,DIM.LUP,DIM.LF,a.pole);let nf=W.clone().sub(r.J).normalize();if(a.keep!==false)nf.addScaledVector(k,-nf.dot(k)).normalize();f.lerp(nf,.7).normalize()}}
 W=wr(f);r=ik(S,W,DIM.LUP,DIM.LF,a.pole);const El=r.J;W=r.end;out.miss=Math.max(out.miss,r.miss);
 const kk=k.clone().addScaledVector(f,-k.dot(f)).normalize(),d=El.clone().sub(S),fa=W.clone().sub(El).normalize();
 // hinge: elbow flexion axis; for a nearly straight arm use the pole
 let h=d.clone().cross(fa);const bend=h.length()/d.length();const hp=a.pole.clone().negate().cross(d).multiplyScalar(-1);let h2=d.clone().normalize().cross(a.pole).multiplyScalar(-1);
 h=h.normalize();if(bend<.12)h.lerp(h2.normalize(),1-bend/.12).normalize();
 const Ru=map(u0,h0,d,h),Rl=map(f0,h0,fa,h),base=b.R.clone(),u1=u0.clone().applyQuaternion(base).normalize(),sw=Q().setFromUnitVectors(u1,d.clone().normalize()).multiply(base);
 b.R.copy(sw).slerp(Ru,.5);abs['upperarm02'+sid]=Ru;
 const k0=g('metacarpal1').t.clone().sub(g('metacarpal4').t),Rh=map(f0,k0,f,kk);abs['lowerarm01'+sid]=Rl.clone().slerp(Rh,.3);abs['lowerarm02'+sid]=map(f0,k0,fa,kk).slerp(Rl,.25);abs['wrist'+sid]=Rh;
 const fn=f0.clone().normalize();abs['k'+s]=k0.clone().addScaledVector(fn,-k0.dot(fn)).normalize();abs['c'+s]=a.curl??1;
 out[s>0?'L':'R']={S,E:El,W,G:a.G.clone(),f:f.clone(),k:kk};}
function leg(b,s,sid,P,abs){const g=n=>B[bi[n+sid]],K0=g('lowerleg01').h,A0=g('foot').h,H0=b.h,t0=K0.clone().sub(H0),s0=A0.clone().sub(K0),H=b.p.clone(),l=P.leg(H,s);
 const r=ik(H,l.A,DIM.LT,DIM.LS,l.pole),td=r.J.clone().sub(H),sv=r.end.clone().sub(r.J);out.miss=Math.max(out.miss,r.miss);
 let hx=td.clone().cross(sv),bend=hx.length()/(DIM.LT*DIM.LS);const hp=td.clone().normalize().cross(l.pole).multiplyScalar(-1);hx.normalize();if(bend<.12)hx.lerp(hp.normalize(),1-bend/.12).normalize();
 b.R.copy(map(t0,X,td,hx));abs['lowerleg01'+sid]=abs['lowerleg02'+sid]=map(s0,X,sv,hx);abs['foot'+sid]=l.foot||rot(Y,s*6);
 Object.assign(out['leg'+(s>0?'L':'R')]={},{H,K:r.J,A:r.end});}
const shoes=[1,-1].map(()=>null);{const p=await bin('shoe.pos',Float32Array),ix=await bin('shoe.idx',Uint32Array);for(const k of [0,1]){const s=k?-1:1,g=new THREE.BufferGeometry(),q=p.slice(),h=B[bi[k?'foot.R':'foot.L']].h,col=new Float32Array(q.length);
 for(let i=0;i<q.length;i+=3){const sole=q[i+1]<-7.93;col.set(sole?[.035,.035,.032]:[.035,.035,.032],i);q[i]=q[i]*s-h.x;q[i+1]-=h.y;q[i+2]-=h.z}
 const id=ix.slice();if(k)for(let i=0;i<id.length;i+=3){const t=id[i];id[i]=id[i+1];id[i+1]=t}
 g.setAttribute('position',new THREE.BufferAttribute(q,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(new THREE.BufferAttribute(id,1));g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75}));m.castShadow=m.receiveShadow=true;scene.add(m);shoes[k]=m}}
const placeShoes=()=>shoes.forEach((m,k)=>{const b=B[bi[k?'foot.R':'foot.L']];m.position.copy(b.p);m.quaternion.copy(b.R)});
const steel=new THREE.MeshPhysicalMaterial({specularIntensity:.4,color:'#605d56',roughness:.93,metalness:.1}),dark=new THREE.MeshStandardMaterial({color:'#3b3934',roughness:.65,metalness:.25}),
 chrome=new THREE.MeshStandardMaterial({color:'#c9c6bf',roughness:.22,metalness:1}),vinyl=()=>new THREE.MeshPhysicalMaterial({specularIntensity:.35,color:'#423f3a',roughness:.95,metalness:0,envMapIntensity:.7}),
 plate=new THREE.MeshPhysicalMaterial({specularIntensity:.4,color:'#504d47',roughness:.95,metalness:.05});
const padMat=vinyl(),seatMat=vinyl(),backMat=vinyl();
const add=(g,m,p,parent=scene)=>{const o=new THREE.Mesh(g,m);if(p)o.position.copy(p);o.castShadow=o.receiveShadow=true;parent.add(o);return o};
const box=(w,h,d,r=.08)=>new RoundedBoxGeometry(w,h,d,4,r);
function rod(a,b,r,m,parent=scene){const d=b.clone().sub(a),o=add(new THREE.CylinderGeometry(r,r,d.length(),28),m,a.clone().add(b).multiplyScalar(.5),parent);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o}
// ---------- shared equipment ----------
export {V,Q,D,lerp,ss,clamp,THREE,scene,add,box,rod,steel,dark,chrome,plate,vinyl,B,bi};
export const mir=(v,s)=>V(v.x*s,v.y,v.z);
export const mid=(a,b,t=.5)=>a.clone().lerp(b,t);
// moving rod/cable between two points: call .set(a,b) every frame
export function link(r,m,parent=scene){const o=add(new THREE.CylinderGeometry(r,r,1,16),m,null,parent);o.set=(a,b)=>{const d=b.clone().sub(a);o.position.copy(a).addScaledVector(d,.5);o.scale.y=Math.max(.001,d.length());o.quaternion.setFromUnitVectors(Y,d.normalize())};return o}
const disc=(r,w,m,parent,x)=>{const o=add(new THREE.CylinderGeometry(r,r,w,56),m,V(x,0,0),parent);o.rotation.z=Math.PI/2;return o};
// barbell along x. plates: [[radius,width],...] from the inside out
export function barbell({plates=[[2.25,.42],[1.75,.3]],half=11,grip=6.5,r=.14}={}){const g=new THREE.Group();scene.add(g);const c=add(new THREE.CylinderGeometry(r,r,grip*2,24),chrome,null,g);c.rotation.z=Math.PI/2;
 for(const s of [1,-1]){disc(.26,half-grip,chrome,g,s*(grip+half)/2);disc(.36,.16,steel,g,s*grip);let x=grip+.1;for(const [R,w] of plates){disc(R,w,plate,g,s*(x+w/2));disc(R*.86,w+.05,dark,g,s*(x+w/2));disc(R*.34,w+.09,plate,g,s*(x+w/2));x+=w+.05}disc(.34,.3,steel,g,s*(x+.17))}return g}
export function ezbar(o={}){return barbell({plates:[[1.45,.36]],half:6.4,grip:4.2,...o})}
// dumbbell along local x
export function dumbbell({r=.62,w=.75,h=1.35}={}){const g=new THREE.Group();scene.add(g);const c=add(new THREE.CylinderGeometry(.15,.15,h,24),chrome,null,g);c.rotation.z=Math.PI/2;for(const s of [1,-1]){const o=add(new THREE.CylinderGeometry(r,r,w,6),dark,V(s*(h/2+w/2),0,0),g);o.rotation.z=Math.PI/2;disc(r*.8,w+.04,plate,g,s*(h/2+w/2))}return g}
// kettlebell: origin at the middle of the handle, handle along local x, bell hangs along local -y. kb.place(G, handleDir, bellDir) puts it in a hand
export function kettlebell({r=.98}={}){const g=new THREE.Group();scene.add(g);const s=add(new THREE.SphereGeometry(r,48,32),plate,V(0,-r-.78,0),g);s.scale.set(1,.96,1);add(new THREE.CylinderGeometry(r*.62,r*.66,.14,40),dark,V(0,-r-.78-r*.9,0),g);
 rod(V(-.52,0,0),V(.52,0,0),.165,steel,g);for(const q of [1,-1]){add(new THREE.SphereGeometry(.165,16,12),steel,V(.52*q,0,0),g);rod(V(.52*q,0,0),V(.66*q,-.98,0),.165,steel,g)}
 g.place=(G,h,b)=>{const y=b.clone().normalize().negate(),x=h.clone().addScaledVector(y,-h.dot(y)).normalize(),z=x.clone().cross(y);g.position.copy(G);g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};return g}
// put an object whose long axis is local x at p, along dir
export const along=(o,p,dir)=>{o.position.copy(p);o.quaternion.setFromUnitVectors(X,dir.clone().normalize())};
// bench: pad from z0 (foot end) to z1 (head end), top at height y, optional back pad hinged at zh with angle deg
export function bench({y=4.5,z0=1.2,z1=-7.4,w=2.7,back=null,zh=-1.0}={}){const g=new THREE.Group();scene.add(g);const L=Math.abs(z1-z0);
 if(back==null)add(box(w,.55,L,.24),vinyl(),V(0,y-.275,(z0+z1)/2),g);
 else{add(box(w,.55,Math.abs(zh-z0),.24),vinyl(),V(0,y-.275,(z0+zh)/2),g);const b=add(box(w,.55,7.2,.24),vinyl(),null,g),a=back*D;b.rotation.x=a;b.position.set(0,y-.275+3.7*Math.sin(a),zh-3.7*Math.cos(a));rod(V(0,y-.9,zh-.4),V(0,y-.6+3.4*Math.sin(a),zh-3.4*Math.cos(a)),.16,steel,g)}
 const zf=z0-1.0,zb=back==null?z1+1.1:zh-2.2;add(box(.7,.5,Math.abs(zb-zf)+.4),steel,V(0,y-.85,(zf+zb)/2),g);for(const z of [zf,zb]){add(box(.6,y-1.1,.6),steel,V(0,(y-1.1)/2+.3,z),g);add(box(3.4,.42,.7),steel,V(0,.24,z),g)}g.rects=[[0,zf,3.4,.7],[0,zb,3.4,.7]];return g}
// weight stack tower standing at (0,0,z) facing the figure; set(lift 0..1)
export function tower({x=0,z=-5,h=16,w=3.9,travel=5,n=14}={}){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);for(const s of [-1,1])add(box(.4,h,.8),steel,V(s*(w/2-.2),h/2,0),g);add(box(w,.5,.9),steel,V(0,h,0),g);add(box(w+1.4,.5,1.2),steel,V(0,.26,0),g);
 for(const s of [-.75,.75])rod(V(s,.5,0),V(s,h-.2,0),.09,chrome,g);const ps=[],ph=.42,sel=6;for(let i=0;i<n;i++)ps.push(add(box(w-1,ph-.05,1.05,.05),plate,V(0,.95+ph*(i+.5),0),g));const cb=add(new THREE.CylinderGeometry(.06,.06,1,10),dark,V(0,1,0),g);
 g.rects=[[x,z,w+1.4,1.2]];g.set=k=>{const l=k*travel;ps.forEach((m,i)=>m.position.y=.95+ph*(i+.5)+(i>=n-sel?l:0));const t=.95+ph*n+l;cb.scale.y=Math.max(.01,h-.2-t);cb.position.y=(h-.2+t)/2};g.set(0);return g}
export function pulley(p,axis=X,r=.42){const g=new THREE.Group();scene.add(g);g.position.copy(p);g.quaternion.setFromUnitVectors(Y,axis);add(new THREE.CylinderGeometry(r,r,.2,40),dark,null,g);add(new THREE.CylinderGeometry(r*.35,r*.35,.34,24),chrome,null,g);return g}
// straight or cambered pulldown bar along x
export function pullbar({half=5.4,bend=1.1,drop=.75}={}){const g=new THREE.Group();scene.add(g);const a=half-bend;rod(V(-a,0,0),V(a,0,0),.14,chrome,g);for(const s of [1,-1]){add(new THREE.SphereGeometry(.14,16,12),chrome,V(s*a,0,0),g);rod(V(s*a,0,0),V(s*half,-drop,0),.14,chrome,g);rod(V(s*(a-2.0),0,0),V(s*(a-.1),0,0),.175,vinyl(),g)}rod(V(0,0,0),V(0,.7,0),.1,steel,g);return g}
// ---------- render loop ----------
const cv=document.getElementById('c');cv.width=W;cv.height=H;const x=cv.getContext('2d');cam.aspect=1;
const MUS=['chest','back','quads','hamstrings','glutes','triceps','biceps','front_delts','side_delts','rear_delts','traps','calves','forearms','abs','adductors','tibialis','neck'];
const hex=h=>{const n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255].map(v=>v/255)};
function theme(n){const T=TH[n];scene.background=new THREE.Color(T.bg);ren.toneMappingExposure=T.exp;scene.environmentIntensity=T.env;rims.forEach(([l,i])=>l.intensity=i*T.rim);floorMat.opacity=T.sh;uni.amb.value.set(...hex(T.amber));uni.red.value.set(...hex(T.red))}
export const TEMPO={UP:1.5,HOLD:.4,DN:2.7,PRE:.1,N:156,REST:141};
const easeDown=t=>{const a=.2;return t<a?t*t/(2*a)/(1-a):t>1-a?1-(1-t)*(1-t)/(2*a)/(1-a):(t-a/2)/(1-a)};
// r: 0 at the start pose, 1 at the turn-round. first:'lift' lifts then lowers; first:'lower' lowers then lifts
export function phase(t,first){const {UP,HOLD,DN,PRE}=TEMPO;t-=PRE;if(t<=0)return 0;if(first==='lower'){if(t<DN)return easeDown(t/DN);if(t<DN+HOLD)return 1;if(t<DN+HOLD+UP)return 1-ss(0,UP,t-DN-HOLD);return 0}
 if(t<UP)return ss(0,UP,t);if(t<UP+HOLD)return 1;if(t<UP+HOLD+DN)return 1-easeDown((t-UP-HOLD)/DN);return 0}
let E,CAM={t:V(0,7,0),d:40},DIR=[14,5,36];
function place(dir=DIR,t=CAM.t,d=CAM.d){cam.position.copy(t).addScaledVector(V(...dir).normalize(),d);cam.up.set(0,1,0);cam.lookAt(t);cam.updateMatrixWorld();cam.updateProjectionMatrix()}
function bounds(){let a=[9,9,-9,-9];const v=V();scene.traverse(o=>{if(!o.isMesh||o===floor||!o.visible||o.userData.nofit)return;const p=o.geometry.attributes.position,st=o===body.m?9:Math.max(1,Math.floor(p.count/160));for(let i=0;i<p.count;i+=st){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(cam);a[0]=Math.min(a[0],v.x);a[1]=Math.min(a[1],v.y);a[2]=Math.max(a[2],v.x);a[3]=Math.max(a[3],v.y)}});return a}
const PARTS=['lower_back','knees','elbows','wrists','shoulders','neck','upper_back','hips','ankles'];
let MODE={set:1,bad:0};
export function apply(r,pull=true){const w=uni.w.value.fill(0),k=.92+.08*Math.min(1,Math.abs(r));if(!(E.noMuscle)){w[MUS.indexOf(E.primary)]=k;for(const m of E.secondary||[])if(m)w[MUS.indexOf(m)]=.4}
 const m=MODE;uni.bad.value.fill(0);if(m.bad>0&&E.fault){for(const f of E.fault.red||[]){const j=PARTS.indexOf(f),q=Math.min(1,m.bad*1.15);if(j>=0)uni.bad.value[j]=q;else w[MUS.indexOf(f)]=-q}if(E.fault.dim!==0)for(let i=0;i<17;i++)if(w[i]>0)w[i]*=1-(E.fault.dim??.45)*m.bad}
 E.update(r,m);applySkin(body);applySkin(eyes);placeShoes();scene.updateMatrixWorld(true)}
let last=null;
export function start(ex){E=ex;DIR=ex.cam||DIR;apply(0);contact([...(ex.rects||[]),...[1,-1].flatMap(s=>{const b=B[bi[s>0?'foot.L':'foot.R']];return b.p.y<1.2?[[b.p.x,b.p.z+.7,1.05,2.6]]:[]})]);
 const measure=()=>{let a=[9,9,-9,-9];for(const r of E.samples||[0,.33,.66,1]){apply(r);place();const b=bounds();a=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]}return a};
 for(let i=0;i<7;i++){const a=measure(),k=Math.tan(13*D)*CAM.d,R=V(1,0,0).applyQuaternion(cam.quaternion),U=V(0,1,0).applyQuaternion(cam.quaternion);CAM.t.addScaledVector(R,(a[0]+a[2])/2*k).addScaledVector(U,(a[1]+a[3])/2*k);CAM.d*=lerp(1,Math.max((a[2]-a[0])/2,(a[3]-a[1])/2)/.872,.95)}
 const paint=n=>{theme(n);ren.render(scene,cam);x.drawImage(ren.domElement,0,0)};
 window.report=()=>{const m=[];for(let i=0;i<=20;i++){apply(i/20);m.push(+out.miss.toFixed(3))}last=null;return {fit:measure().map(v=>+v.toFixed(3)),dist:+CAM.d.toFixed(1),reachMiss:Math.max(...m)}};
 window.shot=i=>{const r=i>=TEMPO.REST?0:E.phase?E.phase(i/30):phase(i/30,E.first||'lift');if(r!==last){apply(r);place();last=r}ren.shadowMap.autoUpdate=false;ren.shadowMap.needsUpdate=true;return ['dark','light'].map(n=>{paint(n);return cv.toDataURL('image/png')})};
 window.still=(r,dir,n='dark',zoom=1,tgt)=>{apply(r);place(dir||DIR,tgt?V(...tgt):CAM.t,CAM.d/zoom);paint(n);last=null;return cv.toDataURL('image/jpeg',.92)};
 // ---- video: segments s (setup), a (first rep, second angle), m (mistake)
 window.vinit=(o)=>{const C0={t:CAM.t.clone(),d:CAM.d},cams={loop:{dir:ex.cam||DIR,...C0}};
  const fit=(dir,states)=>{CAM={t:C0.t.clone(),d:C0.d};DIR=dir;for(let i=0;i<6;i++){let a=[9,9,-9,-9];for(const [r,m] of states){MODE=m;apply(r);place();const b=bounds();a=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]}const k=Math.tan(13*D)*CAM.d,R=V(1,0,0).applyQuaternion(cam.quaternion),U=V(0,1,0).applyQuaternion(cam.quaternion);CAM.t.addScaledVector(R,(a[0]+a[2])/2*k).addScaledVector(U,(a[1]+a[3])/2*k);CAM.d*=lerp(1,Math.max((a[2]-a[0])/2,(a[3]-a[1])/2)/.872,.95)}return {dir,t:CAM.t.clone(),d:CAM.d}};
  const N={set:1,bad:0},rs=(ex.samples||[0,.33,.66,1]).map(r=>[r,N]),st=[0,.33,.66,1].map(u=>[0,{set:u,bad:0}]),bd=(ex.fault&&ex.fault.samples||[0,.33,.66,1]).map(r=>[r,{set:1,bad:1}]);
  cams.a=fit(ex.cam2,rs);cams.s=fit(ex.setup.cam||ex.cam2,st);cams.m=fit(ex.fault.cam||ex.cam,[...bd,...rs]);window.VC=cams;MODE={set:1,bad:0};last=null;
  window.vstate=(seg,t)=>{if(seg==='s')return {r:0,m:{set:clamp((t-.3)/(o.setup-1.0)),bad:0}};if(seg==='a')return {r:ex.phase?ex.phase(t):phase(t,ex.first||'lift'),m:{set:1,bad:0}};
   // the mistake: ramps in as the rep starts and clears as it ends; stretched to fit the voice
   const T0=TEMPO.PRE+TEMPO.UP+TEMPO.HOLD+TEMPO.DN,ts=ex.fault.phase?t/o.mistake*ex.fault.len:null;if(ts!=null){const q=ex.fault.phase(ts);return {r:q[0],m:{set:1,bad:q[1]}}}
   const hold=Math.max(0,o.mistake-T0-.35),peak=(ex.first==='lower'?TEMPO.DN:TEMPO.UP)+TEMPO.PRE+.1,tt=t<peak?t:t<peak+hold?peak:t-hold,r=phase(tt,ex.first||'lift');return {r,m:{set:1,bad:ss(.12,.72,r)}}};
  window.vshot=(seg,i,themes=['dark','light'])=>{const q=vstate(seg,i/30),c=cams[seg],k=seg+JSON.stringify(q);if(k!==last){MODE=q.m;apply(q.r);place(c.dir,c.t,c.d);last=k}ren.shadowMap.autoUpdate=false;ren.shadowMap.needsUpdate=true;return themes.map(n=>{paint(n);return cv.toDataURL('image/png')})};
  window.vkey=(seg,i)=>JSON.stringify(vstate(seg,i/30));window.vmiss=()=>{let a=0;const o2={};for(const [n,L] of [['s',rs&&st],['m',bd]]){let q=0;for(const [r,m] of L){MODE=m;apply(r);q=Math.max(q,out.miss)}o2[n]=+q.toFixed(3)}MODE={set:1,bad:0};last=null;return o2}};
 window.views=E.views||[0,.5,1];window.ready=1}
