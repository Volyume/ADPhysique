// group wJ: suspended and ball planks, carries, landmine core, hanging and lever holds, twists, ball throws
import {start,V,Q,D,lerp,ss,clamp,rot,rod,add,box,link,barbell,dumbbell,along,bench,steel,dark,chrome,plate,vinyl,out,DIM,THREE,scene,B,bi} from '../kit.js';
import {pose,fk as armFK,dir} from './_e_arms.js';
import {thumbFlat} from './_wD.js';
import {line,bend,straps,palm,openHands,tip,layBent,layY,headRest2,chain,legFK,win,armMix,legMix,handsFwd,flatHand,thumb,chestF,headF,handOnHip} from './_wD2.js';
import {walk} from './_wD3.js';
export * from './_wD3.js';
export {bench,thumbFlat,along,barbell,dumbbell,B,bi};
export const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
// one hold per segment: slowly into position, breathing hold, slowly back. use with reps:1.4
export const holdP=t=>{t=t*1.4-.1;return t<=0||t>=4.5?0:t<1.3?ss(0,1.3,t):t<3.1?1-.03*Math.sin(Math.PI*(t-1.3)/.9)**2:1-ss(3.1,4.5,t)};
export const HOLD={reps:1.4,phase:holdP};
// alternate drives, left then right, each cycle p seconds long inside a 4.7 s loop with n cycles
export const drive=n=>t=>{if(t<=0||t>=4.7)return 0;const u=(t*n/4.7)%1,h=u<.5?u*2:u*2-1;return (u<.5?1:-1)*Math.sin(Math.PI*h)**2};
// first part of the mistake section wrong, the rest clean. f = value over time (n cycles in the section)
export const wrongFirst=(f,k=1)=>u=>[f(u*4.7*k),ss(.02,.12,u)*(1-ss(.44,.56,u)),1];
// ---- hands on the floor, feet hanging in straps. legs(r,s,m)->0..1 knee drive of that side; dy(r,m) hips; sp(r,m) rounding
export const ZA=-5.2,LR=9.75,A0=V(0,12.4-Math.sqrt(LR*LR-9),-8.2),HX=2.3;
const ay=z=>12.4-Math.sqrt(LR*LR-(z-ZA)**2);
// foot on the strap circle at distance len from the hip
export function footAt(H,len){const dy=H.y-12.4,dz=H.z-ZA,d=Math.hypot(dy,dz),a=(LR*LR-len*len+d*d)/(2*d),h=Math.sqrt(Math.max(0,LR*LR-a*a)),uy=dy/d,uz=dz/d;const c=[[12.4+uy*a-uz*h,ZA+uz*a+uy*h],[12.4+uy*a+uz*h,ZA+uz*a-uy*h]].sort((p,q)=>p[1]-q[1])[0];return V(0,c[0],c[1])}
export function hung({leg,hip,rects=[],...e}){const st=straps(ZA);let hz=null;
 start({primary:'abs',secondary:[],cam:[27,3,20],cam2:[-29,6,14],setup:{cam:[27,3,20]},follow:0,...e,fault:{red:['hips'],cam:[34,4,4],...e.fault},rects:[...st.rects,[HX,5,1.1,2],[-HX,5,1.1,2],[0,-1,2.6,9]],update(r,m){const b=m.bad,q=1-m.set;
  const lg=(H,s)=>{const o=leg(H,s,r,m);st.put(s>0?0:1,o.A,o.foot);return o},base=(h,l)=>({neck:-13,head:-7,clav:{p:5},...openHands,leg:l,arm:(S,s)=>({...palm(HX,h,s,4),pole:V(s,.2,-1)})}),L0=(H,s)=>({A:V(.8*s,A0.y,A0.z),pole:V(0,-1,0),foot:rot(X,118)});
  if(hz==null)hz=line(A0,5.12,base(5,L0)).S.z+.12;const B=line(A0,5.12,base(hz,q?lg:L0)),P=base(hz,lg);
  if(q)bend(B,B.P.clone().add(V(0,-1.0*q,-.15*q)),{...P,spine:-20*q,neck:-13+14*q},B.S.clone().add(V(0,-.5*q,-.1*q)));
  else{const h=hip(r,m);bend(B,B.P.clone().add(V(0,h.y||0,h.z||0)),{...P,spine:h.sp||0,neck:-13+(h.nk||0)},B.S.clone().add(V(0,0,h.sz||0)))}thumbFlat()}})}
export {ay};
import {at,dirOf,toe,keys,footShadows,liveFeet} from "./_c_squat_hinge.js";
export {at,dirOf,toe,keys,footShadows,liveFeet};
// exercise ball standing on the floor with a soft shadow that moves with it. put(z,x)
export function HB(R,color='#6b675f'){const b=add(new THREE.SphereGeometry(R,72,48),new THREE.MeshStandardMaterial({color,roughness:.55})),sh=blob(R*2.6);for(const y of [0,.5,-.5]){const t=new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(1-y*y*.72)*R*1.0,.028,8,80),dark);t.rotation.x=Math.PI/2;t.position.y=y*.85*R;b.add(t)}
 b.put=(z,x=0)=>{b.position.set(x,R,z);b.quaternion.copy(rot(X,z/R/D).multiply(rot(Z,90)));sh.position.x=x;sh.position.z=z};return b}
// soft round floor shadow. .k = strength
export function blob(size){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');for(const [bl,a,r] of [[13,.45,30],[6,.6,16]]){g.filter=`blur(${bl}px)`;g.fillStyle=`rgba(0,0,0,${a})`;g.beginPath();g.arc(64,64,r,0,7);g.fill()}
 const m=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,toneMapped:false}),fl=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'),o=new THREE.Mesh(new THREE.PlaneGeometry(size,size),m);o.rotation.x=-Math.PI/2;o.position.y=.013;o.userData.nofit=true;o.k=1;o.onBeforeRender=()=>{m.opacity=fl.material.opacity*o.k};scene.add(o);return o}
// centre -> one side (+1) -> other side (-1) -> centre, once per segment with reps:1.4. a = dwell share at each end
export const wave=u=>u<=0||u>=1?0:u<.24?ss(0,.24,u):u<.29?1:u<.70?1-2*ss(.29,.70,u):u<.75?-1:-1+ss(.75,1,u);
export const waveP=t=>wave((t*1.4-.05)/4.6),WAVE={reps:1.4,phase:waveP,samples:[0,.5,1,-.5,-1],views:[0,1,-1]};
// one faulty swing over and back, then a clean one
export const waveFault=u=>u<.5?[wave(u/.5),ss(.02,.12,u)*(1-ss(.36,.47,u)),1]:[wave((u-.5)/.49),0,0];
// two quick thrown swings, then one steady clean one
export const waveRush=u=>u<.48?[wave((u/.48*2)%1),ss(.01,.06,u)*(1-ss(.42,.48,u)),1]:[wave((u-.5)/.49),0,0];
// ---- medicine ball
export function medBall(R=1.15){const b=add(new THREE.SphereGeometry(R,56,40),new THREE.MeshStandardMaterial({color:'#4a463f',roughness:.8}));for(const a of [0,1]){const s=new THREE.Mesh(new THREE.TorusGeometry(R*.995,.035,10,72),dark);if(a)s.rotation.y=Math.PI/2;b.add(s)}b.R=R;const sh=blob(R*2.6);b.shade=()=>{sh.position.x=b.position.x;sh.position.z=b.position.z;sh.k=clamp(1-(b.position.y-R)/7)};return b}
// hands on both sides of a ball at C. ex = sideways direction, back 0 beside .. 1 behind the ball
export const ballArm=(C,R,{ex=X,back=.3,pole=[.9,-1,-.2],R0=null}={})=>(S,s)=>{const f=C.clone().sub(S).normalize(),n=ex.clone().multiplyScalar(s*lerp(1,.62,back)).addScaledVector(f,-.62*back).normalize();f.addScaledVector(n,-f.dot(n)).normalize();const pm=n.clone().negate(),pl=V(pole[0]*s,pole[1],pole[2]);if(R0)pl.applyQuaternion(R0);return {G:C.clone().addScaledVector(n,R-.26).addScaledVector(f,.1),f,k:thumb(f,pm,s),pole:pl,curl:.28}};
// ---- sitting on the floor, leaning back, turning side to side. C0 = load in front of the chest, C1 = touching the floor on the left
export function twistSit({C0=[0,3.9,.2],C1=[3.3,.5,-1.6],lift=1,lean=42,arm,place,stiff=0,tw=62,rush=0,...e}){const HY=.98;
 start({primary:'abs',secondary:[],follow:0,cam:[17,8,31],cam2:[-27,9,18],setup:{cam:[17,8,31]},...WAVE,...e,fault:{red:['shoulders'],cam:[8,10,33],phase:rush?waveRush:waveFault,...e.fault},rects:[[0,-.4,3.4,2.8]],update(r,m){const b=m.bad,q=1-m.set,a=Math.abs(r),g=Math.sign(r)||1,k=1-.9*stiff*b,wide=rush?1+.12*b:1;
  const t=r*tw*k*wide,p=-lean*(1-.55*q)-2*a*k-5*rush*b,dn=stiff?1-.36*b:1;
  const az=r*(1-.25*stiff*b),e1=ss(0,1,a),c0=V(...C0),c1=V(C1[0]*g,C1[1],C1[2]);const w=a*dn,C=c0.clone().lerp(c1,w);C.x+=g*.75*Math.sin(Math.PI*w);C.z+=1.1*Math.sin(Math.PI*w);if(q)C.add(V(0,.35*q,.9*q));
  pose({pelvis:V(0,HY+.02,-.2),pitch:p,yaw:r*7*k,twist:t,side:-r*13*k,spine:lerp(14,20,a)+6*q,neck:lerp(6,2,a),head:4,clav:{e:lerp(0,-4,a),p:lerp(9,16,a)},arm:arm(C,r,b),
   leg:(H,s)=>{const F={A:V(1.15*s,.71,4.4),pole:V(.10*s,1,.3),foot:rot(Y,5*s)};if(!lift)return F;const up=ss(s>0?0:.35,s>0?.65:1,1-q),yy=rot(Y,-r*7),T={A:V(.95*s,2.7+.1*a,4.75).applyQuaternion(yy),pole:V(.08*s,1,.1),foot:rot(Y,3*s).multiply(rot(X,-12))};return up>=1?T:{A:F.A.lerp(T.A,up),pole:F.pole.lerp(T.pole,up),foot:F.foot.slerp(T.foot,up)}}});
  if(lift)liveFeet([[0,-.4,3.4,2.8]]);place&&place(C,r)}})}
// ---- walking on the spot with a side load. arm(S,s,m), bad(b) -> {side,hx,p,sp,nk}
export function sideWalk({arm,place,bad=()=>({}),n=6,...e}){const t0=.1,t1=4.55,d=(t1-t0)/n,x=1.0,phase=t=>t<=t0||t>=t1?0:(t-t0)/(t1-t0);
 start({primary:'abs',secondary:[],follow:0,samples:[0,.083,.25,.4],views:[0,.083,.25],phase,...e,fault:{phase:u=>u>=.99?[0,0,0]:[u,ss(.06,.28,u)*(1-ss(.52,.70,u)),1],...e.fault},update(r,m){const b=m.bad,q=1-m.set,u=r*n,i=clamp(Math.floor(u),0,n-1),k=clamp(u-i),l=u>0&&u<n?Math.sin(Math.PI*ss(0,1,k)):0,sw=i%2?-1:1,env=ss(0,.6,u)*(1-ss(n-.6,n,u)),f=bad(b),h=1-win(q,.05,.92);
  pose({pelvis:V(-.16*Math.sin(Math.PI*clamp(u,0,n))*env+(f.hx||0),8.52-.05*l-3.5*h,-2.5*h),pitch:1+46*h+(f.p||0),spine:2+8*h+(f.sp||0),side:f.side||0,neck:-10*h+(f.nk||0),head:-10*h,clav:{L:{e:lerp(-3,-7,b),p:0},R:{e:-3+(f.re||0),p:0}},
   leg:(H,s)=>{const a=s===sw?l:0,g=a*(1-k*.75);return {A:V(x*s,.71+1.15*a,.85*a),foot:rot(Y,6*s).multiply(rot(X,20*g)),pole:V(.12*s,0,1)}},arm:(S,s)=>arm(S,s,m,h)});footShadows();place(m)}})}
