import * as THREE from 'three';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), Q=()=>new THREE.Quaternion(), D=Math.PI/180;
const W=1080,H=1350,FPS=30;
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
for(const [x,y,z,i,c] of [[-14,14,-12,2.6,'#ffffff'],[14,12,-13,2.0,'#ffe2b8'],[-14,6,12,.55,'#dfe6ff']]){const l=new THREE.DirectionalLight(c,i);l.position.set(x,y,z);l.target.position.set(0,9,0);scene.add(l,l.target)}
// floor: only takes shadow, so it blends into the app background
const floor=new THREE.Mesh(new THREE.CircleGeometry(60,64),new THREE.ShadowMaterial({opacity:.42}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);

// ---------- body ----------
const rig=await (await fetch('rig.json')).json(), B=rig.bones, bi=Object.fromEntries(B.map((b,i)=>[b.name,i]));
B.forEach(b=>{b.h=V(...b.head);b.t=V(...b.tail);b.R=Q();b.p=V(0,0,0)});
const uni={act:{value:0},trap:{value:0}};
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
float shoe(vec3 p){return smoothstep(-7.28,-7.32,p.y);}
`;
bodyMat.onBeforeCompile=s=>{Object.assign(s.uniforms,{uAct:uni.act,uTrap:uni.trap});
 s.vertexShader='attribute vec3 rest;varying vec3 vR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=rest;');
 s.fragmentShader='varying vec3 vR;uniform float uAct,uTrap;\n'+MASK+s.fragmentShader
 .replace('#include <color_fragment>',`#include <color_fragment>
  float mS=side(vR),mT=traps(vR)*uTrap,mH=shorts(vR),mF=shoe(vR);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.90,.33,.012),mS*mix(.8,1.,uAct)*(1.-.7*uTrap));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.16,.17),mT);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.014,.013),max(mH,mF));
  if(vR.y<-7.45)discard;`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.88,max(mH,mF));')
 .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.40,.03)*mS*uAct*.42+vec3(.9,.2,.2)*mT*.28;');};
const body=await skin('body',bodyMat), eyes=await skin('eyes',new THREE.MeshStandardMaterial({color:'#8f8a80',roughness:.4}));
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
 loc.spine05=rot(V(1,0,0),-3);loc.spine03=rot(V(1,0,0),1+(p.lean||0));loc.spine01=rot(V(1,0,0),2);
 loc.neck01=rot(V(1,0,0),-1-(p.shrug||0)*.25);loc.head=rot(V(1,0,0),2+(p.shrug||0)*.3);
 const cl=lerp(-5,6,clamp(p.theta/90))+(p.shrug||0);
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
 const piv=V(PIV.x*s,PIV.y-(p.drop||0),PIV.z);if(p.shrug)piv.y+=.0;
 const E=piv.clone().addScaledVector(u,LUP),d=E.clone().sub(b.p);
 const f=mir(V(0,0,1)).addScaledVector(u,.06).normalize();if(p.shrug){const Wt=E.clone().addScaledVector(f,f0.length());f.copy(Wt.sub(b.p).addScaledVector(d.clone().normalize(),-LUP)).normalize()}const h=d.clone().cross(f);
 const Ru=map(u0,h0,d,h),Rl=map(f0,h0,f,h);
 const base=b.R.clone(),u1=u0.clone().applyQuaternion(base).normalize(),sw=Q().setFromUnitVectors(u1,d.clone().normalize()).multiply(base);
 b.R.copy(sw).slerp(Ru,.5);abs['upperarm02'+sd]=Ru;
 // hand: thumb side towards the shoulder side (neutral at the bottom)
 const k0=g('metacarpal1').t.clone().sub(g('metacarpal4').t),k=d.clone().normalize().negate();
 const Rh=map(f0,k0,f,k);abs['lowerarm01'+sd]=Rl.clone().slerp(Rh,.3);abs['lowerarm02'+sd]=Rl.clone().slerp(Rh,.75);abs['wrist'+sd]=Rh;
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
const steel=new THREE.MeshStandardMaterial({color:'#4b4a46',roughness:.42,metalness:.55}),dark=new THREE.MeshStandardMaterial({color:'#2f2e2b',roughness:.5,metalness:.4}),
 chrome=new THREE.MeshStandardMaterial({color:'#c9c6bf',roughness:.22,metalness:1}),vinyl=()=>new THREE.MeshStandardMaterial({color:'#34332f',roughness:.62,metalness:0}),
 plate=new THREE.MeshStandardMaterial({color:'#3a3935',roughness:.55,metalness:.4});
const padMat=vinyl(),seatMat=vinyl(),backMat=vinyl();[padMat,seatMat,backMat].forEach(m=>{m.emissive=new THREE.Color(C.amber);m.emissiveIntensity=0});
const add=(g,m,p,parent=scene)=>{const o=new THREE.Mesh(g,m);if(p)o.position.copy(p);o.castShadow=o.receiveShadow=true;parent.add(o);return o};
const box=(w,h,d,r=.08)=>new RoundedBoxGeometry(w,h,d,4,r);
function rod(a,b,r,m,parent=scene){const d=b.clone().sub(a),o=add(new THREE.CylinderGeometry(r,r,d.length(),28),m,a.clone().add(b).multiplyScalar(.5),parent);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o}
const BZ=-2.35; // frame plane behind the back pad
add(box(1.0,.5,9.2),steel,V(0,.3,-1.3));add(box(6.2,.5,.9),steel,V(0,.3,BZ-2.2));add(box(3.4,.5,.8),steel,V(0,.3,2.7));
add(box(.9,PIV.y+.2,.7),steel,V(0,(PIV.y+.5)/2,BZ-.25));                         // spine post
add(box(PIV.x*2+1.0,.75,.6),steel,V(0,PIV.y,BZ-.3));                               // cross beam with the two pivots
const seat=new THREE.Group();scene.add(seat);
add(box(3.7,.62,3.5,.26),seatMat,V(0,SEAT-.31,.45),seat);add(box(1.5,.2,2.4),dark,V(0,SEAT-.72,.3),seat);rod(V(0,SEAT-.8,.2),V(0,SEAT-3.0,.2),.24,chrome,seat);
rod(V(0,.4,.2),V(0,2.75,.2),.4,steel);const pin=rod(V(.4,2.4,.2),V(.95,2.4,.2),.11,chrome);add(new THREE.SphereGeometry(.2,24,16),new THREE.MeshStandardMaterial({color:C.amber,roughness:.4}),V(1.05,2.4,.2));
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
 padMat.emissiveIntensity=(p.glowPads||0)*.55;backMat.emissiveIntensity=(p.glowBack||0)*.4;}

// ---------- 2D ----------
for(const [f,w,u] of [['Inter',400,'Inter-Regular'],['Inter',500,'Inter-Medium'],['Inter',600,'Inter-SemiBold'],['ID',700,'InterDisplay-Bold']]){const ff=new FontFace(f,`url(${u}.ttf)`,{weight:w});await ff.load();document.fonts.add(ff)}
const cv=document.getElementById('c');cv.width=W;cv.height=H;const x=cv.getContext('2d');
const pr=v=>{const q=v.clone().project(cam);return [(q.x+1)/2*W,(1-q.y)/2*H]};
const al=(a,f)=>{if(a<=.001)return;x.save();x.globalAlpha=a;f();x.restore()};
const text=(s,X,Y,f,c,a='left')=>{x.font=f;x.fillStyle=c;x.textAlign=a;x.fillText(s,X,Y)};
const T=window.TL; // timeline in seconds
const inout=(t,a,b,d=.35)=>ss(a,a+d,t)*(1-ss(b-d,b,t));
function caption(t,a,b,label,lines,col=C.amber){al(inout(t,a,b),()=>{const y=1094+(1-ss(a,a+.45,t))*18;
 x.fillStyle=col;x.beginPath();x.roundRect(64,y-30,8,38,4);x.fill();text(label,92,y,'600 34px Inter',C.muted);
 lines.forEach((l,i)=>text(l,64,y+78+i*66,'700 56px ID',C.ink))})}
const dot=(p,r,c,fill)=>{x.beginPath();x.arc(p[0],p[1],r,0,7);if(fill){x.fillStyle=c;x.fill()}else{x.strokeStyle=c;x.lineWidth=6;x.stroke()}};

const LO=9,HI=88;
const rep=(t,up=1.25,hold=.45,dn=2.6)=>t<=0?0:t<up?ss(0,up,t)*1:t<up+hold?1:t<up+hold+dn?1-easeDown((t-up-hold)/dn):0;
const easeDown=t=>{const a=.18;return t<a?t*t/(2*a)/(1-a):t>1-a?1-(1-t)*(1-t)/(2*a)/(1-a):(t-a/2)/(1-a)}; // steady lowering
const CY=4.3+rep.length*0; // loop period
const cyc=t=>rep(((t%CY)+CY)%CY,1.2,.35,2.5);
const cams={hero:[[14.5,13.4,37.5],[0,9.1,0]],hero2:[[17.5,12.8,36],[0,9.1,0]],fit:[[5.5,12.2,29],[0,9.6,0]],fit2:[[7,12.0,28],[0,9.6,0]],pads:[[14.5,12.8,23.5],[.9,9.8,0]],front:[[0,11.3,39],[0,9.3,0]],shr:[[-5.5,19.5,21.5],[0,10.7,0]],end:[[-16,13,36.5],[0,9.1,0]],end2:[[-12,12.8,38],[0,9.1,0]]};
function setCam(a,b,k){const A=cams[a],E=cams[b];cam.position.set(...A[0].map((v,i)=>lerp(v,E[0][i],k)));cam.lookAt(V(...A[1].map((v,i)=>lerp(v,E[1][i],k))));cam.setViewOffset(W,H,0,VO,W,H);cam.updateMatrixWorld()}
let VO=165;
function frameLoop(t){VO=140;const r=cyc(t);setState({theta:lerp(LO,HI,r),act:ss(.05,.9,r)});setCam('hero','hero',0);ren.render(scene,cam);x.drawImage(ren.domElement,0,0)}
function draw(t){VO=165;let p={theta:LO,act:.15},c=['hero','hero2',0],over=()=>{};
 if(t<T.b){const r=rep(t-.5,1.2,.4,2.4);p={theta:lerp(LO,HI,r),act:lerp(.35,1,r)};c=['hero','hero2',ss(0,T.b,t)]}
 else if(t<T.c){const s=ss(T.b+1.1,T.b+3.5,t);p={theta:LO,act:.0,drop:1.25*(1-s)};c=['fit','fit2',(t-T.b)/(T.c-T.b)];
  over=()=>{const a=inout(t,T.b+.35,T.c-.1),ok=ss(T.b+3.4,T.b+3.8,t);al(a,()=>{for(const l of lev){const q=pr(V(PIV.x*l.s,PIV.y,PIV.z)),sh=pr(V(PIV.x*l.s,PIV.y-p.drop,PIV.z));
    if(1-ok>.01){x.save();x.globalAlpha*=1-ok;x.strokeStyle=C.ink;x.lineWidth=4;x.setLineDash([10,10]);x.beginPath();x.moveTo(...q);x.lineTo(...sh);x.stroke();x.restore()}
    dot(q,30,C.amber);dot(sh,11,C.ink,1);if(ok){x.save();x.globalAlpha*=ok*(1-ss(T.b+3.8,T.b+4.6,t))*.9;dot(q,30+34*ss(T.b+3.4,T.b+4.5,t),C.amber);x.restore()}}
    const q=pr(V(PIV.x,PIV.y,PIV.z));tag(q[0]+62,q[1]-70,'Pivot',q,34);const sh=pr(V(-PIV.x,PIV.y-p.drop,PIV.z));tag(sh[0]-62,sh[1]-70,'Shoulder joint',sh,16,1)})}}
 else if(t<T.d){const a=inout(t,T.c+.2,T.c+2.6,.5),b=inout(t,T.c+2.0,T.d,.5);p={theta:LO,act:0,glowBack:a,glowPads:b};c=['fit2','pads',ss(T.c,T.c+1.6,t)];
  over=()=>{al(b,()=>{const l=lev[0],q=pr(l.pad.getWorldPosition(V()));tag(q[0]-10,q[1]+190,'Lever pad',q,10)})}}
 else if(t<T.f){const r=rep(t-T.d-.9,1.9,T.e-T.d-2.55,2.9);p={theta:lerp(LO,HI,r),act:lerp(.1,1,r)};c=['front','front',0];
  over=()=>{const a=inout(t,T.d+.3,T.e+.1);const w=5.9;al(a,()=>{const y=PIV.y,A=pr(V(-w,y,PIV.z)),E=pr(V(w,y,PIV.z));x.strokeStyle=C.ink;x.lineWidth=4;x.setLineDash([14,12]);x.globalAlpha*=.8;x.beginPath();x.moveTo(...A);x.lineTo(...E);x.stroke();x.setLineDash([]);tag(64,E[1]-235,'Shoulder height',[112,E[1]],4);
     })
   al(inout(t,T.d+.6,T.f),()=>{for(const s of [1,-1]){const R=3.95;x.lineCap='round';for(const [e,cc,lw] of [[HI,C.line,8],[p.theta,C.amber,10]]){x.strokeStyle=cc;x.lineWidth=lw;x.beginPath();for(let k=0;k<=40;k++){const th=lerp(LO,e,k/40)*D,q=pr(V(s*(PIV.x+R*Math.sin(th)),PIV.y-R*Math.cos(th),PIV.z));k?x.lineTo(...q):x.moveTo(...q)}x.stroke()}}});
   const t0=T.e+.25;al(inout(t,t0,T.f-.1),()=>{for(let i=0;i<3;i++){const on=ss(t0+.1+i*.95,t0+.35+i*.95,t);const X=W-100-(2-i)*92;dot([X,120],36,C.line,1);if(on)al(on,()=>dot([X,120],36,C.amber,1));text(String(i+1),X,133,'600 36px Inter',on>.5?C.bg:C.ink,'center')}})}}
 else if(t<T.g){const u=t-T.f,sh=ss(.35,1.25,u)*(1-ss(4.0,4.7,u));const r=ss(.4,1.3,u)*(1-ss(4.0,4.75,u));p={theta:lerp(LO,64,r),act:.0,shrug:23*sh,trap:sh};c=['shr','shr',0];
  over=()=>{al(ss(1.0,1.35,u)*(1-ss(4.1,4.5,u)),()=>{const q=[W-132,132];dot(q,52,C.err,1);x.strokeStyle=C.bg;x.lineWidth=11;x.lineCap='round';for(const k of [1,-1]){x.beginPath();x.moveTo(q[0]-18,q[1]-18*k);x.lineTo(q[0]+18,q[1]+18*k);x.stroke()}
    const n=pr(V(-1.1,PIV.y+.95,.25));tag(n[0]-110,n[1]-90,'Traps',n,8,1)})}}
 else{const r=cyc(t-T.g-.1);p={theta:lerp(LO,HI,r),act:lerp(.25,1,r)};c=['end','end2',ss(T.g,T.end,t)];}
 setState(p);setCam(...c);ren.render(scene,cam);x.drawImage(ren.domElement,0,0);
 const g=x.createLinearGradient(0,900,0,1080);g.addColorStop(0,'rgba(27,27,25,0)');g.addColorStop(1,'rgba(27,27,25,1)');x.fillStyle=g;x.fillRect(0,900,W,450);
 over();
 al(1-ss(T.b-.35,T.b,t),()=>{text('Machine lateral raise',64,1146,'700 76px ID',C.ink);x.fillStyle=C.amber;x.beginPath();x.arc(78,1207,12,0,7);x.fill();text('Side delts',106,1221,'500 42px Inter',C.muted)});
 caption(t,T.b,T.c,'Set up',['Line your shoulders up','with the pivots']);
 caption(t,T.c,T.d,'Set up',['Back on the pad, upper','arms on the lever pads']);
 caption(t,T.d,T.e,'Raise',['Out to the sides,','to shoulder height']);
 caption(t,T.e,T.f,'Lower',['Slowly, over two','to three seconds']);
 caption(t,T.f,T.g,'Watch for',['Shrugging moves the','work to your traps'],C.err);
 caption(t,T.g,T.end+9,'Every rep',['Arms only,','smooth all the way']);
 // short dips to the background between angles
 let k=0;for(const n of ['b','d','f','g'])k=Math.max(k,1-ss(0,.2,Math.abs(t-T[n])));k=Math.max(k,1-ss(0,.3,t+.12),ss(T.end-.35,T.end-.03,t));if(k>0){x.save();x.globalAlpha=k;x.fillStyle=C.bg;x.fillRect(0,0,W,H);x.restore()}
}
function tag(X,Y,s,q,gap,left){x.font='600 32px Inter';const w=x.measureText(s).width+40;const x0=Math.min(left?X-w:X,W-36-w);const ex=left?X:X, dx=ex-q[0],dy=Y-q[1],L=Math.hypot(dx,dy);x.strokeStyle=C.ink;x.lineWidth=3;x.beginPath();x.moveTo(q[0]+dx/L*gap,q[1]+dy/L*gap);x.lineTo(clamp(ex,x0+14,x0+w-14),Y);x.stroke();x.fillStyle=C.raised;x.beginPath();x.roundRect(x0,Y-28,w,56,14);x.fill();text(s,x0+20,Y+11,'600 32px Inter',C.ink)}
window.LOOP=CY;
window.shot=(t,loop)=>{x.globalAlpha=1;loop?frameLoop(t):draw(t);return cv.toDataURL('image/jpeg',.93)};
window.ready=1;

window.dbg=(p,cp,ct,fov)=>{const f=cam.fov;cam.fov=fov||26;cam.updateProjectionMatrix();VO=0;setState({drop:0,act:.5,...p});cams.x=[cp,ct];setCam('x','x',0);cam.updateProjectionMatrix();ren.render(scene,cam);x.drawImage(ren.domElement,0,0);cam.fov=f;cam.updateProjectionMatrix();return cv.toDataURL('image/jpeg',.9)};
