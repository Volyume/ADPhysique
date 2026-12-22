const TH={dark:{bg:'#262623',amber:'#F5A623',red:'#E5484D',exp:.86,rim:1,env:.32,sh:.42},light:{bg:'#F4F5F5',amber:'#B06F00',red:'#E5484D',exp:.80,rim:.25,env:.42,sh:.30}};
import * as THREE from 'three';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), Q=()=>new THREE.Quaternion(), D=Math.PI/180;
const W=1080,H=1080,FPS=30;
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
const rims=[];for(const [x,y,z,i,c] of [[-14,14,-12,2.6,'#ffffff'],[14,12,-13,2.0,'#ffe2b8'],[-14,6,12,.55,'#dfe6ff']]){const l=new THREE.DirectionalLight(c,i);if(z<0)rims.push([l,i]);l.position.set(x,y,z);l.target.position.set(0,9,0);scene.add(l,l.target)}
const fc=document.createElement('canvas');fc.width=fc.height=1024;const floorMat=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(24,24),floorMat);floor.rotation.x=-Math.PI/2;floor.position.y=.01;scene.add(floor);
function contact(rects){const c=fc.getContext('2d');c.clearRect(0,0,1024,1024);const S=1024/24;for(const [bl,a] of [[26,.35],[9,.6]]){c.filter=`blur(${bl}px)`;c.fillStyle=`rgba(0,0,0,${a})`;for(const [X,Z,w,d] of rects){c.beginPath();c.roundRect((X-w/2+12)*S,(Z-d/2+12)*S,w*S,d*S,10);c.fill()}}floorMat.map=new THREE.CanvasTexture(fc);floorMat.needsUpdate=true}
// ---------- body ----------
const rig=await (await fetch('rig.json')).json(), B=rig.bones, bi=Object.fromEntries(B.map((b,i)=>[b.name,i]));
B.forEach(b=>{b.h=V(...b.head);b.t=V(...b.tail);b.R=Q();b.p=V(0,0,0)});
const uni={act:{value:0},trap:{value:0},amb:{value:new THREE.Vector3()},red:{value:new THREE.Vector3()}};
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
float shorts(vec3 p){float x=abs(p.x);return smoothstep(-1.52,-1.48,p.y)*smoothstep(2.12,2.08,p.y)*step(x,2.6);}
float vest(vec3 p){float x=abs(p.x),y=p.y;float xm=y<4.75?2.45:mix(1.98,1.46,smoothstep(4.75,5.9,y));float bk=smoothstep(.25,-.05,p.z);float ny=mix(5.35,6.05,bk)+pow(clamp(x/.98,0.,1.4),3.2)*mix(1.25,.75,bk);
 return smoothstep(1.9,1.94,y)*smoothstep(xm+.025,xm-.025,x)*smoothstep(ny+.03,ny-.03,y);}
float shoe(vec3 p){return smoothstep(-7.28,-7.32,p.y);}
`;
bodyMat.onBeforeCompile=s=>{Object.assign(s.uniforms,{uAct:uni.act,uTrap:uni.trap,uAmb:uni.amb,uRed:uni.red});
 s.vertexShader='attribute vec3 rest;varying vec3 vR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=rest;');
 s.fragmentShader='varying vec3 vR;uniform float uAct,uTrap;uniform vec3 uAmb,uRed;\n'+MASK+s.fragmentShader
 .replace('#include <color_fragment>',`#include <color_fragment>
  float mS=side(vR),mT=traps(vR)*uTrap,mH=shorts(vR),mF=shoe(vR);
  float mV=vest(vR)*(1.-mH);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.072,.066),mV);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.014,.013),max(mH,mF));
  if(vR.y<-7.45)discard;`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.88,max(max(mH,mF),mV));')
 .replace('#include <dithering_fragment>',`#include <dithering_fragment>
  {float nv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);float base=max(dot(diffuseColor.rgb,vec3(.3333)),.004);
   float lit=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.3333))/base;float sd=mix(.84,1.,smoothstep(.05,.5,lit))*mix(.92,1.,smoothstep(.1,.6,nv));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,uAmb*sd,mS*uAct);gl_FragColor.rgb=mix(gl_FragColor.rgb,uRed*sd,mT);}`);};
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
// frame quaternion from a direction and a reference axis
const frame=(d,h)=>{const x=d.clone().normalize(),y=h.clone().addScaledVector(x,-h.dot(x)).normalize(),z=x.clone().cross(y);return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
const map=(d0,h0,d,h)=>frame(d,h).multiply(frame(d0,h0).invert());
const rot=(ax,a)=>Q().setFromAxisAngle(ax.clone().normalize(),a*D);

const SEAT=4.75, HIPY=5.62, Z0=.0;          // seat top, hip height when set correctly
const LUP=B[bi['upperarm01.L']].h.distanceTo(B[bi['lowerarm01.L']].h);
export const PIV={x:2.17,y:0,z:0};
function pose(p){p.drop=p.drop||0; // p: theta (deg), drop (seat too low), shrug (deg), lean (deg), hands
 const hip0=B[bi['upperleg02.L']].h, dy=HIPY-hip0.y-p.drop, off=V(0,dy,Z0);
 const loc={};                                     // local rotations
 loc.root=rot(V(1,0,0),0);
 loc.spine05=rot(V(1,0,0),-3+(p.fwd||0));loc.spine03=rot(V(1,0,0),1+(p.lean||0));loc.spine01=rot(V(1,0,0),2);
 loc.neck01=rot(V(1,0,0),-1-(p.shrug||0)*.25);loc.head=rot(V(1,0,0),2-(p.fwd||0)*.55+(p.shrug||0)*.3);
 const cl=lerp(-1.5,3.5,clamp(p.theta/90))+(p.shrug||0);
 loc['clavicle.L']=rot(V(0,0,1),cl);loc['clavicle.R']=rot(V(0,0,1),-cl);
 const abs={};
 B.forEach((b,i)=>{
  const P=b.parent<0?null:B[b.parent];
  if(P){b.p.copy(b.h).sub(P.h).applyQuaternion(P.R).add(P.p);b.R.copy(P.R)}else{b.p.copy(b.h).add(off);b.R.identity()}
  if(loc[b.name])b.R.multiply(loc[b.name]);
  const s=b.name.endsWith('.R')?-1:1, nm=b.name.replace(/\.[LR]$/,''), mir=v=>V(v.x*s,v.y,v.z);
  if(nm==='upperarm01'&&b.name!==nm){arm(b,s,mir,p,abs)}
  else if(abs[b.name])b.R.copy(abs[b.name]);
  else if(nm==='upperleg02'){leg(b,s,mir,p,abs)}
  else if(/^finger[2-5]-/.test(nm)){const k=nm.slice(-1);b.R.multiply(rot(abs['k'+s],-s*[0,62,78,50][k]))}
  else if(/^finger1-/.test(nm)){const k=nm.slice(-1);b.R.multiply(rot(abs['k'+s],-s*[0,26,34,40][k]))}
 });
}
function arm(b,s,mir,p,abs){const sd=s>0?'.L':'.R',g=n=>B[bi[n+sd]];
 const S0=g('upperarm01').h,E0=g('lowerarm01').h,W0=g('wrist').h,u0=E0.clone().sub(S0),f0=W0.clone().sub(E0),h0=u0.clone().cross(f0);
 const th=p.theta*D,fw=.16,c=Math.sqrt(1-fw*fw);const u=mir(V(Math.sin(th)*c,-Math.cos(th)*c,fw));
 const piv=V(PIV.x*s,PIV.y,PIV.z),E=piv.clone().addScaledVector(u,LUP),fn=mir(V(0,0,1)).addScaledVector(u,.06).normalize(),LF=f0.length(),Wt=E.clone().addScaledVector(fn,LF);
 const S=b.p.clone(),hint=E.clone();if(p.tuck)hint.add(V(-s*1.15*p.tuck,-.5*p.tuck,-.9*p.tuck));
 const v=Wt.clone().sub(S),D0=Math.min(v.length(),LUP+LF-.02),vn=v.clone().normalize(),ca=(LUP*LUP+D0*D0-LF*LF)/(2*LUP*D0),pole=hint.sub(S);pole.addScaledVector(vn,-pole.dot(vn)).normalize();
 const El=S.clone().addScaledVector(vn,ca*LUP).addScaledVector(pole,Math.sqrt(Math.max(0,1-ca*ca))*LUP),d=El.clone().sub(S),f=Wt.clone().sub(El).normalize(),h=d.clone().cross(f);window.slip=Math.max(window.slip||0,p.tuck?0:El.distanceTo(E));window.reach=Math.max(window.reach||0,v.length()-D0);
 const Ru=map(u0,h0,d,h),Rl=map(f0,h0,f,h);
 const base=b.R.clone(),u1=u0.clone().applyQuaternion(base).normalize(),sw=Q().setFromUnitVectors(u1,d.clone().normalize()).multiply(base);
 b.R.copy(sw).slerp(Ru,.5);abs['upperarm02'+sd]=Ru;
 // hand: thumb side towards the shoulder side (neutral at the bottom)
 const k0=g('metacarpal1').t.clone().sub(g('metacarpal4').t),k=u.clone().negate();
 const Rh=map(f0,k0,fn,k);abs['lowerarm01'+sd]=Rl.clone().slerp(Rh,.3);abs['lowerarm02'+sd]=Rl.clone().slerp(Rh,.75);abs['wrist'+sd]=Rh;
 abs['k'+s]=k0.clone().addScaledVector(f0.clone().normalize(),-k0.dot(f0.clone().normalize())).normalize();
}
function leg(b,s,mir,p,abs){const sd=s>0?'.L':'.R',g=n=>B[bi[n+sd]];
 const K0=g('lowerleg01').h,A0=g('foot').h,H0=b.h,t0=K0.clone().sub(H0),s0=A0.clone().sub(K0),X=V(1,0,0);
 const A=mir(V(1.95,8.17-7.46+.0,3.35)),Hp=b.p.clone(),v=A.clone().sub(Hp),L1=t0.length(),L2=s0.length(),dd=Math.min(v.length(),L1+L2-.01);
 const a=Math.acos((L1*L1+dd*dd-L2*L2)/(2*L1*dd));const pole=V(s*.10,1,.9),vn=v.clone().normalize();pole.addScaledVector(vn,-pole.dot(vn)).normalize();
 const K=Hp.clone().addScaledVector(vn,Math.cos(a)*L1).addScaledVector(pole,Math.sin(a)*L1),td=K.clone().sub(Hp),sdv=A.clone().sub(K);
 const hx=sdv.clone().cross(td).normalize();if(hx.x<0)hx.negate();
 b.R.copy(map(t0,X,td,hx));abs['lowerleg01'+sd]=abs['lowerleg02'+sd]=map(s0,X,sdv,hx);abs['foot'+sd]=rot(V(0,1,0),s*6);
}
// pivot = shoulder joint at mid range
pose({theta:50,drop:0});PIV.y=B[bi['upperarm01.L']].p.y;PIV.x=B[bi['upperarm01.L']].p.x;PIV.z=B[bi['upperarm01.L']].p.z;

const shoes=[1,-1].map(()=>null);{const p=await bin('shoe.pos',Float32Array),ix=await bin('shoe.idx',Uint32Array);for(const k of [0,1]){const s=k?-1:1,g=new THREE.BufferGeometry(),q=p.slice(),h=B[bi[k?'foot.R':'foot.L']].h,col=new Float32Array(q.length);
 for(let i=0;i<q.length;i+=3){const sole=q[i+1]<-7.93;col.set(sole?[.035,.035,.032]:[.035,.035,.032],i);q[i]=q[i]*s-h.x;q[i+1]-=h.y;q[i+2]-=h.z}
 const id=ix.slice();if(k)for(let i=0;i<id.length;i+=3){const t=id[i];id[i]=id[i+1];id[i+1]=t}
 g.setAttribute('position',new THREE.BufferAttribute(q,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(new THREE.BufferAttribute(id,1));g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75}));m.castShadow=m.receiveShadow=true;scene.add(m);shoes[k]=m}}
const placeShoes=()=>shoes.forEach((m,k)=>{const b=B[bi[k?'foot.R':'foot.L']];m.position.copy(b.p);m.quaternion.copy(b.R)});
// ---------- machine ----------
const steel=new THREE.MeshPhysicalMaterial({specularIntensity:.4,color:'#605d56',roughness:.93,metalness:.1}),dark=new THREE.MeshStandardMaterial({color:'#3b3934',roughness:.65,metalness:.25}),
 chrome=new THREE.MeshStandardMaterial({color:'#c9c6bf',roughness:.22,metalness:1}),vinyl=()=>new THREE.MeshPhysicalMaterial({specularIntensity:.35,color:'#423f3a',roughness:.95,metalness:0,envMapIntensity:.7}),
 plate=new THREE.MeshPhysicalMaterial({specularIntensity:.4,color:'#504d47',roughness:.95,metalness:.05});
const padMat=vinyl(),seatMat=vinyl(),backMat=vinyl();
const add=(g,m,p,parent=scene)=>{const o=new THREE.Mesh(g,m);if(p)o.position.copy(p);o.castShadow=o.receiveShadow=true;parent.add(o);return o};
const box=(w,h,d,r=.08)=>new RoundedBoxGeometry(w,h,d,4,r);
function rod(a,b,r,m,parent=scene){const d=b.clone().sub(a),o=add(new THREE.CylinderGeometry(r,r,d.length(),28),m,a.clone().add(b).multiplyScalar(.5),parent);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o}
const BZ=-2.35; // frame plane behind the back pad
add(box(1.0,.5,9.2),steel,V(0,.3,-1.3));add(box(6.2,.5,.9),steel,V(0,.3,BZ-2.2));add(box(3.4,.5,.8),steel,V(0,.3,2.7));
add(box(.9,PIV.y+.2,.7),steel,V(0,(PIV.y+.5)/2,BZ-.25));                         // spine post
add(box(PIV.x*2+1.0,.75,.6),steel,V(0,PIV.y,BZ-.3));                               // cross beam with the two pivots
const seat=new THREE.Group();scene.add(seat);
add(box(3.7,.62,3.5,.26),seatMat,V(0,SEAT-.31,.45),seat);add(box(1.5,.2,2.4),dark,V(0,SEAT-.72,.3),seat);rod(V(0,SEAT-.8,.2),V(0,SEAT-3.0,.2),.24,chrome,seat);
rod(V(0,.4,.2),V(0,2.75,.2),.4,steel);const pin=rod(V(.4,2.4,.2),V(.95,2.4,.2),.11,chrome);add(new THREE.SphereGeometry(.2,24,16),chrome,V(1.05,2.4,.2));
const back=add(box(2.7,5.0,.55,.24),backMat,V(0,PIV.y-2.35,-1.2));add(box(.8,.8,.8),dark,V(0,PIV.y-2.6,-1.75));
// tower
const TZ=BZ-2.4;for(const x of [-1.75,1.75])add(box(.35,14.2,.7),steel,V(x,7.3,TZ));add(box(3.85,.4,.8),steel,V(0,14.3,TZ));
for(const x of [-.75,.75])rod(V(x,.5,TZ),V(x,14.1,TZ),.09,chrome);
const N=13,SEL=5,ph=.42,plates=[];for(let i=0;i<N;i++){plates.push(add(box(2.9,ph-.05,1.0,.05),plate,V(0,.95+ph*(i+.5),TZ)))}
const cable=add(new THREE.CylinderGeometry(.05,.05,1,10),dark,V(0,10,TZ));
// levers
const PADR=.40,OFF=.91,RPAD=2.0;
const lev=[1,-1].map(s=>{const g=new THREE.Group();g.position.set(PIV.x*s,PIV.y,0);scene.add(g);
 const hub=add(new THREE.CylinderGeometry(.52,.52,.62,48),dark,V(0,0,BZ+.25),g);hub.rotation.x=Math.PI/2;const cap=add(new THREE.CylinderGeometry(.27,.27,.7,40),chrome,V(0,0,BZ+.28),g);cap.rotation.x=Math.PI/2;
 // built for theta = 0: u = (0,-1), outward n = (s,0)
 const X=s*OFF,Y=-RPAD,z0=BZ+.25,gz=PIV.z+.16*LUP+3.55;
 rod(V(0,0,z0),V(X,-.95,z0),.23,steel,g);add(new THREE.SphereGeometry(.23,20,14),steel,V(X,-.95,z0),g);rod(V(X,-.95,z0),V(X,Y,z0),.23,steel,g);add(new THREE.SphereGeometry(.23,20,14),steel,V(X,Y,z0),g);
 rod(V(X,Y,z0),V(X,Y,gz),.13,chrome,g);
 const pad=rod(V(X,Y,-.75),V(X,Y,1.55),PADR,padMat,g);for(const z of [-.75,1.55]){const e=add(new THREE.CylinderGeometry(PADR*.98,PADR*.8,.1,32),dark,V(X,Y,z+(z<0?-.04:.04)),g);e.rotation.x=z<0?-Math.PI/2:Math.PI/2}
 const gx=-s*.30,gy=-LUP+.02;add(new THREE.SphereGeometry(.13,20,14),chrome,V(X,Y,gz),g);rod(V(X,Y,gz),V(X,gy-.85,gz),.13,chrome,g);add(new THREE.SphereGeometry(.13,20,14),chrome,V(X,gy-.85,gz),g);
 rod(V(X,gy-.85,gz),V(gx,gy-.85,gz),.13,chrome,g);add(new THREE.SphereGeometry(.13,20,14),chrome,V(gx,gy-.85,gz),g);rod(V(gx,gy-.85,gz),V(gx,gy+.72,gz),.17,vinyl(),g);
 return {g,s,pad}});

function setState(p){const drop=p.drop||0;pose(p);uni.act.value=p.act;uni.trap.value=p.trap||0;applySkin(body);applySkin(eyes);placeShoes();
 seat.position.y=-drop;const tl=p.lever??p.theta;lev.forEach(l=>l.g.rotation.z=l.s*tl*D);
 const lift=clamp((tl-8)/80)*3.4+.0;plates.forEach((m,i)=>{m.position.y=.95+ph*(i+.5)+(i>=N-SEL?lift:0)});const top=.95+ph*N+lift;cable.scale.y=14.1-top;cable.position.y=(14.1+top)/2;
 }


window.slip=window.reach=0;contact([[0,-1.3,1.0,9.2],[0,-4.55,6.2,.9],[0,2.7,3.4,.8],[0,TZ,3.9,.8],...[1,-1].map(k=>{const b=B[bi[k>0?'foot.L':'foot.R']];return [b.p.x+.05*k,b.p.z+.75,1.05,2.6]})]);
const cv=document.getElementById('c');cv.width=W;cv.height=H;const x=cv.getContext('2d');
const LO=9,HI=88,UP=1.5,HOLD=.4,DN=2.7;
const easeDown=t=>{const a=.2;return t<a?t*t/(2*a)/(1-a):t>1-a?1-(1-t)*(1-t)/(2*a)/(1-a):(t-a/2)/(1-a)};
const rep=(t,hold=HOLD)=>t<=0?0:t<UP?ss(0,UP,t):t<UP+hold?1:t<UP+hold+DN?1-easeDown((t-UP-hold)/DN):0;
const st=r=>({theta:lerp(LO,HI,r),act:lerp(.82,1,r)});
const S=window.TL;
function state(t){ // full video
 if(t<S.r1){const k=ss(S.lean0,S.lean1,t);return {p:{theta:LO,act:.82,fwd:19*(1-k),tuck:1-ss(S.lean0+.45,S.lean1+.35,t)},c:'side'}}
 if(t<S.r2)return {p:st(rep(t-S.r1-.25)),c:'front',arc:ss(S.r1+.2,S.r1+.5,t)*(1-ss(S.r2-.45,S.r2-.15,t))};
 if(t<S.w)return {p:st(rep(t-S.r2-.25)),c:'left'};
 const r=rep(t-S.w-.3,S.whold),th=lerp(LO,80,r),sh=ss(24,74,th);return {p:{theta:th,act:lerp(.9,.4,sh),shrug:17*sh,trap:ss(.25,.8,sh)},c:'high'}}
const loopState=t=>{const r=rep(t-.1);return {p:{theta:lerp(LO,HI,r),act:lerp(.94,1,r)},c:'hero'}};
const dirs={hero:[14.5,4.3,37.5],front:[0,2.2,39],left:[-19,3.6,34],side:[27,4.2,24],high:[-7,8.5,34]};
const cams={};
function place(c,dist){const d=V(...dirs[c.n]).normalize();cam.position.copy(c.t).addScaledVector(d,dist);cam.up.set(0,1,0);cam.lookAt(c.t);cam.updateMatrixWorld();cam.updateProjectionMatrix()}
function bounds(){let a=[9,9,-9,-9];const v=V();scene.traverse(o=>{if(!o.isMesh||o===floor)return;const p=o.geometry.attributes.position,st=o===body.m?7:1;for(let i=0;i<p.count;i+=st){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(cam);a[0]=Math.min(a[0],v.x);a[1]=Math.min(a[1],v.y);a[2]=Math.max(a[2],v.x);a[3]=Math.max(a[3],v.y)}});return a}
const POS={side:[{theta:LO,fwd:19,tuck:1},{theta:LO}],high:[{theta:LO},{theta:80,shrug:20},{theta:55}]};
function measure(c){let a=[9,9,-9,-9];for(const p of POS[c.n]||[{theta:LO},{theta:45},{theta:HI}]){setState({act:1,...p});scene.updateMatrixWorld(true);place(c,c.d);const b=bounds();a=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]}return a}
cam.aspect=1;for(const n in dirs){const c=cams[n]={n,t:V(0,7.2,0),d:38};for(let i=0;i<5;i++){const a=measure(c),hw=(a[2]-a[0])/2,hh=(a[3]-a[1])/2,m=Math.max(hw,hh),k=Math.tan(13*D)*c.d;const R=V(1,0,0).applyQuaternion(cam.quaternion),U=V(0,1,0).applyQuaternion(cam.quaternion);c.t.addScaledVector(R,(a[0]+a[2])/2*k).addScaledVector(U,(a[1]+a[3])/2*k);c.d*=lerp(1,m/.865,.95)}}
const DM=Math.max(...Object.values(cams).map(c=>c.d));for(const c of Object.values(cams))c.d=c.n==='hero'?c.d*.99:DM; // one distance, so the figure is one size in every shot
window.report=()=>{const o={DM};for(const n in cams)o[n]=measure(cams[n]).map(v=>+v.toFixed(3));o.slip_mm=+(window.slip*100).toFixed(1);o.reach_mm=+(window.reach*100).toFixed(1);return o};
const hex=h=>{const n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255].map(v=>v/255)};
function theme(n){const T=TH[n];scene.background=new THREE.Color(T.bg);ren.toneMappingExposure=T.exp;scene.environmentIntensity=T.env;rims.forEach(([l,i])=>l.intensity=i*T.rim);floorMat.opacity=T.sh;uni.amb.value.set(...hex(T.amber));uni.red.value.set(...hex(T.red))}
const pr=v=>{const q=v.clone().project(cam);return [(q.x+1)/2*W,(1-q.y)/2*H]};
function paint(q,n){theme(n);ren.render(scene,cam);x.globalAlpha=1;x.drawImage(ren.domElement,0,0);
 if(q.arc>0){x.globalAlpha=q.arc;x.strokeStyle=TH[n].amber;x.lineWidth=7;x.lineCap='round';if(q.p.theta>LO+.6)for(const s of [1,-1]){x.beginPath();for(let k=0;k<=48;k++){const th=lerp(LO,q.p.theta,k/48)*D,w=pr(V(s*(PIV.x+3.95*Math.sin(th)),PIV.y-3.95*Math.cos(th),PIV.z));k?x.lineTo(...w):x.moveTo(...w)}x.stroke()}x.globalAlpha=1}}
let last='',res;
window.shot=(t,loop)=>{const q=loop?loopState(t):state(t),key=JSON.stringify(q);if(key===last)return res;last=key;setState(q.p);scene.updateMatrixWorld(true);place(cams[q.c],cams[q.c].d);res=['dark','light'].map(n=>{paint(q,n);return cv.toDataURL('image/png')});return res};
window.dbg=(p,dir,tgt,dist,n)=>{setState({act:1,...p});scene.updateMatrixWorld(true);dirs.x=dir;place({n:'x',t:V(...tgt)},dist);paint({p},n);last='';return cv.toDataURL('image/jpeg',.92)};
window.ready=1;
