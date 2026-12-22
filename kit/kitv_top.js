const TH={dark:{bg:'#262623',amber:'#F5A623',red:'#F44336',exp:.86,rim:1,env:.32,sh:.42},light:{bg:'#F4F5F5',amber:'#B06F00',red:'#C62828',exp:.80,rim:.25,env:.42,sh:.30}};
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
const uni={keep:{value:new Array(17).fill(0)},bad:{value:new Array(9).fill(0)},side:{value:window.SIDE||0},w:{value:new Array(17).fill(0)},act:{value:0},trap:{value:0},amb:{value:new THREE.Vector3()},red:{value:new THREE.Vector3()}};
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
bodyMat.onBeforeCompile=s=>{Object.assign(s.uniforms,{uW:uni.w,uBad:uni.bad,uK:uni.keep,uRed:uni.red,uSide:uni.side,uAmb:uni.amb});
 s.vertexShader='attribute vec3 rest;varying vec3 vR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=rest;');
 s.fragmentShader='varying vec3 vR;uniform float uW[17];uniform float uSide;uniform vec3 uRed;uniform float uBad[9];uniform float uK[17];uniform vec3 uAmb;\n'+MASK+s.fragmentShader
 .replace('#include <color_fragment>',`#include <color_fragment>
  float mH=shorts(vR),mF=shoe(vR);
  float mV=vest(vR)*(1.-mH);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.072,.066),mV);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.014,.013),max(mH,mF));
  if(vR.y<-7.45)discard;`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.88,max(max(mH,mF),mV));')
 .replace('#include <dithering_fragment>',`#include <dithering_fragment>
  {float nv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);float base=max(dot(diffuseColor.rgb,vec3(.3333)),.004);
   float lit=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.3333))/base;float sd=mix(.84,1.,smoothstep(.05,.5,lit))*mix(.92,1.,smoothstep(.1,.6,nv));
   float sF=1.-step(.5,abs(uSide))*smoothstep(.02,-.02,uSide*vR.x);float mA=0.;for(int i=0;i<17;i++){float kw=max(uW[i],uK[i]);if(kw>.001)mA=max(mA,kw*mM(i,vR)*((i==13||(abs(uSide)>1.5&&!(i==5||i==6||i==7||i==8||i==9||i==12)))?1.:sF));}gl_FragColor.rgb=mix(gl_FragColor.rgb,uAmb*sd,mA);float mR=0.;for(int i=0;i<9;i++){if(uBad[i]>.001)mR=max(mR,uBad[i]*mB(i,vR));}gl_FragColor.rgb=mix(gl_FragColor.rgb,uRed*sd,mR);for(int i=0;i<17;i++){if(uW[i]<-.001)gl_FragColor.rgb=mix(gl_FragColor.rgb,uRed*sd,-uW[i]*mM(i,vR));}}`);};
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
