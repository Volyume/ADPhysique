// shared pieces for squats, lunges, hinges, shrugs, raises
import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,bench,box,add,rod,link,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi,mid} from '../kit.js';
export * from '../kit.js';
const X=V(1,0,0),Y=V(0,1,0);
// rest-space point carried by a bone (torso attachments); valid inside arm() and after pose()
export const at=(p,n='spine01')=>{const b=B[bi[n]];return p.clone().sub(b.h).applyQuaternion(b.R).add(b.p)};
export const dirOf=(d,n='spine01')=>d.clone().applyQuaternion(B[bi[n]].R);
// smooth keyframes [[r,v],...] (monotone cubic)
export function keys(r,k){const n=k.length,m=[],d=[];for(let i=0;i<n-1;i++)d.push((k[i+1][1]-k[i][1])/(k[i+1][0]-k[i][0]));for(let i=0;i<n;i++)m.push(i===0||i===n-1?0:d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]));
 let i=0;while(i<n-2&&r>k[i+1][0])i++;const h=k[i+1][0]-k[i][0],t=clamp((r-k[i][0])/h),t2=t*t,t3=t2*t;return k[i][1]*(2*t3-3*t2+1)+h*m[i]*(t3-2*t2+t)+k[i+1][1]*(3*t2-2*t3)+h*m[i+1]*(t3-t2)}
// shoes that bend at the ball of the foot, so a raised heel keeps the toes flat on the floor
const shoes=scene.children.filter(o=>o.isMesh&&o.material.vertexColors&&o.geometry.attributes.color),base=shoes.map(m=>m.geometry.attributes.position.array.slice()),lastA=[0,0];
const Z0=.85,L=.75,SO=-.71;
function bendShoe(k,a){if(Math.abs(lastA[k]-a)<1e-6)return;lastA[k]=a;const g=shoes[k].geometry,p=g.attributes.position.array,b=base[k];
 for(let i=0;i<p.length;i+=3){const s=b[i+2]-Z0,h=b[i+1]-SO;if(s<=0||a<1e-4){p[i+1]=b[i+1];p[i+2]=b[i+2];continue}
  const R=L/a,f=Math.min(s,L)/L*a,e=Math.max(0,s-L);const y=R*(1-Math.cos(f))+e*Math.sin(f),z=R*Math.sin(f)+e*Math.cos(f);p[i+1]=SO+y+h*Math.cos(f);p[i+2]=Z0+z-h*Math.sin(f)}
 g.attributes.position.needsUpdate=true;g.computeVertexNormals()}
// foot whose flat ankle position is A0, heel raised by deg, toes stay planted. yaw in degrees (+ = towards +x)
export function toe(A0,s,deg=0,yaw=6*s){const a=Math.max(0,deg)*D;bendShoe(s>0?0:1,a);const qy=rot(Y,yaw),q=qy.clone().multiply(rot(X,deg));if(deg<=.01)return {A:A0.clone(),foot:q};
 const R=L/a,e=V(0,SO+R*(1-Math.cos(a)),Z0+R*Math.sin(a)).applyQuaternion(q),anchor=V(0,SO,Z0+L).applyQuaternion(qy);return {A:V(A0.x+anchor.x-e.x,A0.y+anchor.y-e.y,A0.z+anchor.z-e.z),foot:q}}
// arm hanging / raised to the side: th deg from vertical in the frontal plane, zf forward drift, soft = extra elbow bend forward
export function side(S,s,th,{zf=.14,soft=.28}={}){const t=th*D,u=V(s*Math.sin(t),-Math.cos(t),zf).normalize(),f=V(u.x,u.y,zf+soft).normalize(),W=S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF);
 const k=V(0,0,1).addScaledVector(f,-f.z).normalize(),pm=f.clone().cross(k).multiplyScalar(s);return {G:W.addScaledVector(f,DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:V(s*.2,0,-1)}}
export const relaxed=(S,s,th=9)=>({...side(S,s,th,{zf:.04,soft:.22}),curl:.28});
export const backBar={y:6.25,z:-.80};
// arms holding a bar across the upper back
export const rackArm=(gx=3.7)=>(S,s)=>{const c=at(V(0,backBar.y,backBar.z));return {G:V(gx*s,c.y,c.z),k:V(-s,0,0),f:V(.10*s,.95,.12),pole:V(.35*s,-1,-.55)}};
export const barOnBack=bar=>{const c=at(V(0,backBar.y,backBar.z));bar.position.copy(c)};
// torso pitch that keeps the bar on the back at world z
export const pitchFor=(Hz,z)=>{const R=Math.hypot(backBar.y-.46,backBar.z-.26);return Math.asin(clamp((z-Hz)/R,-1,1))/D+Math.atan2(.26-backBar.z,backBar.y-.46)/D};
// hip position from shin lean and thigh lean (deg), ankle at z 0
export const hip=(sh,th)=>V(0,.71+DIM.LS*Math.cos(sh*D)+DIM.LT*Math.cos(th*D),DIM.LS*Math.sin(sh*D)-DIM.LT*Math.sin(th*D));
// contact shadows that travel with stepping feet (the kit's floor shadow is baked at the start pose)
const floorM=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');let fs=null;
export function footShadows(){if(!fs){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),S=256/6;for(const [bl,a] of [[.6,.35],[.21,.6]]){g.filter=`blur(${bl*S}px)`;g.fillStyle=`rgba(0,0,0,${a})`;g.beginPath();g.roundRect(128-.525*S,128-1.3*S,1.05*S,2.6*S,8);g.fill()}
  fs=[1,-1].map(()=>{const m=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(6,6),m);o.rotation.x=-Math.PI/2;o.userData.nofit=true;o.userData.k=1;o.onBeforeRender=()=>{m.opacity=floorM.material.opacity*o.userData.k};scene.add(o);return o})}
 floorM.visible=false;fs.forEach((o,i)=>{const b=B[bi[i?'foot.R':'foot.L']],p=V(0,SO,1.3).applyQuaternion(b.R).add(b.p),heel=clamp((b.p.y+.25-p.y)/1.6-.6,0,1),gap=clamp(p.y);
  const len=lerp(1,.55,heel);o.scale.set(1,len,1);o.position.set(b.p.x,.012+i*.001,p.z+.35-1.0*len);o.userData.k=1-clamp(gap*.95)})}
// ---------- lunges: left leg in front ----------
export const LG={zf:2.65,zr:-6.63,x:1.1,bot:[4.42,-.14]};
// mode 'split' feet stay; 'fwd' steps the left foot out; 'back' steps the right foot back
export function lunge(r,mode,{pitch=[3,8],arm,neck=0,rearX=LG.x,top}={}){const {zf,zr,x,bot}=LG;let H,L_,R_;const h=mode==='split'?1:ss(0,.52,r),lift=Math.sin(Math.PI*h);
 if(mode==='split'){H=V(0,lerp(7.5,bot[0],r),lerp(-1.1,bot[1],r));L_=()=>toe(V(x,.71,zf),1,0,4);R_=()=>toe(V(-rearX,.71,zr),-1,lerp(44,72,r),-2)}
 else if(mode==='fwd'){H=V(0,keys(r,[[0,8.52],[.25,8.2],[.52,6.95],[1,bot[0]]]),keys(r,[[0,zr],[.25,zr+2.3],[.52,-1.35],[1,bot[1]]]));
  L_=()=>{const a=lift*22-14*ss(.25,.45,r)*(1-ss(.45,.6,r));bendShoe(0,0);return {A:V(x,.71+lift*.95+(a<0?.14*-a/14:0),lerp(zr,zf,h)),foot:rot(Y,4).multiply(rot(X,a))}};R_=()=>toe(V(-x,.71,zr),-1,keys(r,[[0,0],[.12,2],[.52,42],[1,72]]),-2)}
 else{H=V(0,keys(r,[[0,8.52],[.25,8.05],[.52,6.6],[1,bot[0]]]),keys(r,[[0,zf],[.25,zf-1.1],[.52,-.5],[1,bot[1]]]));
  L_=()=>toe(V(x,.71,zf),1,0,4);R_=()=>{const f=toe(V(-x,.71,lerp(zf,zr,h)),-1,keys(r,[[0,0],[.2,30],[.52,48],[1,72]]),-2);f.A.y+=lift*.8;return f}}
 pose({pelvis:H,pitch:lerp(pitch[0],pitch[1],r),neck,arm,leg:(h_,s)=>({...(s>0?L_():R_()),pole:V((s>0?.06:-.03),s>0?.15:-.5,1)})});if(mode!=='split')footShadows()}
// ---------- hinge ----------
// th thigh lean, sh shin lean, pt torso pitch, all [start,end]; barZ optional fixed bar line; returns bar centre
export function hinge(r,{th=[2,33],sh=[1,4],pt=[0,68],gx=2.35,x=1.35,db=false,barZ=null,clear=0,yaw=6}={}){
 const a=lerp(...th,r)*D,b=lerp(...sh,r)*D,K=V(0,.71+DIM.LS*Math.cos(b),DIM.LS*Math.sin(b)),H=V(0,K.y+DIM.LT*Math.cos(a)-.03,K.z-DIM.LT*Math.sin(a)),p=lerp(...pt,r);let gz=0,gy=0;
 pose({pelvis:H,pitch:p,neck:-p*.12,head:-p*.10,clav:{e:-3,p:0},
  arm:(S,s)=>{const Ln=DIM.LUP+DIM.LF+DIM.GR-.06,dx=gx-2.17;gz=barZ??1.2;for(let i=0;i<4;i++){gy=S.y-Math.sqrt(Ln*Ln-(S.z-gz)**2-dx*dx);if(barZ!=null)break;const t=clamp((gy-K.y)/(H.y-K.y));gz=(gy>K.y?lerp(K.z+.98,H.z+1.28,t):lerp(.72,K.z+.94,clamp((gy-.71)/(K.y-.71))))+clear}
   return db?{G:V(gx*s,gy,gz),k:V(-s*.94,0,.34),pole:V(.3*s,0,-1)}:{G:V(gx*s,gy,gz),k:V(-s,0,0),pole:V(.3*s,0,-1)}},
  leg:(h,s)=>({A:V(x*s,.71,0),pole:V(.12*s,0,1),foot:rot(Y,yaw*s)})});
 return V(0,gy,gz)}
// ---------- shrug ----------
// straight arms hang from the shoulders; hold(S,s,Ln) gives the grip
export const LEN=DIM.LUP+DIM.LF+DIM.GR-.05;
export const drop=(S,x,z,L_=LEN)=>S.y-Math.sqrt(L_*L_-(S.x-x)**2-(S.z-z)**2);
export function shrug(r,arm,{x=1.35,pitch=2,yaw=8,e=[-6,19]}={}){pose({pelvis:V(0,8.55,0),pitch,neck:0,head:-1,clav:{e:lerp(...e,r),p:0},arm,leg:(h,s)=>({A:V(x*s,.71,0),pole:V(.12*s,0,1),foot:rot(Y,yaw*s)})})}
