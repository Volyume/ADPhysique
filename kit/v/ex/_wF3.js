// group wF: carries with dumbbells, handstands
import {start as start0,V,D,lerp,ss,clamp,rot,out,DIM,THREE,scene,add,box,rod,dumbbell,along,steel,dark,plate,pose as kpose} from '../kit.js';
import {body,flat,mix,go,twice,ST,FREE,A,T,t2r,armOf,LEN,thumbWrap} from './_k_ballistic.js';
import {footShadows,toe} from './_c_squat_hinge.js';
import {palm} from './_a_press.js';
import {breath} from './_j_arms_core.js';
export {V,D,lerp,ss,clamp,rot,out,DIM,THREE,scene,add,box,rod,dumbbell,along,steel,dark,plate,flat,mix,go,twice,ST,FREE,A,T,t2r,palm,breath,footShadows,LEN,armOf};
const X=V(1,0,0),Y=V(0,1,0);
// steps on the spot. base/bad = channels, setupPose(q,p), arm(p)(S,s) optional, after(p,bad) places the weights
export function carryDB({base,bad,setupPose,arm,after,fault,lean=1.5,...e}){const n=6,t0=.12,t1=4.58,d=(t1-t0)/n,x=.98,q=flat({...ST,pt:lean,...base}),fb=flat(bad);
 go({phase:twice,follow:0,...e,fault:{phase:u=>[t2r(Math.min(T,u*T)),ss(.06,.28,u)*(1-ss(.52,.68,u)),1],...fault},times:[0,.5,1.24,2],update(t,m={set:1,bad:0}){const sq=1-m.set,u=(t-t0)/d,i=clamp(Math.floor(u),0,n-1),k=clamp(u-i),l=Math.sin(Math.PI*ss(0,1,k)),L=u>0&&u<n?l:0,sw=i%2?-1:1,env=ss(0,.6,u)*(1-ss(n-.6,n,u));
  let p={...q,hx:-.17*Math.sin(Math.PI*clamp(u,0,n))*env,hy:-.05-.04*L};if(m.bad>0)p=mix(p,fb,m.bad);if(sq>0)p=setupPose(sq,p);
  body(p,{...(arm?{arm:arm(p)}:{}),leg:(h,s)=>{const a=s===sw?L:0,g=a*(1-k*.75);return {A:V(x*s,.71+1.15*a,.85*a),foot:rot(Y,6*s).multiply(rot(X,20*g)),pole:V(.05*s,0,1)}}});footShadows();after(p,m)}})}
// ---- upside down on the hands. chest faces -z, fingers +z. S0 [y,z] shoulders, p trunk pitch (180 = vertical), la/lb leg directions (deg from down, turning back: 90 back, 180 up), or a fixed ankle per leg
export const legDir=(H,la,len,x,pf=38,yaw=0)=>({A:V(x,H.y-Math.cos(la*D)*len,H.z-Math.sin(la*D)*len),pole:V(.04*Math.sign(x),-Math.sin(la*D),Math.cos(la*D)),foot:rot(X,la+pf)});
export const LL=DIM.LT+DIM.LS-.05;
export function inv({S0,p=180,spine=0,neck=0,head=0,gx=2.45,turn=6,gz=.87,clav={e:16,p:2},pole,leg}){let P=V(0,S0[0]-5.35*Math.cos(p*D),S0[1]-5.35*Math.sin(p*D));for(let i=0;i<4;i++){
  kpose({pelvis:P,pitch:p,spine,neck,head,clav,arm:(S,s)=>({...palm(gx,gz,s,turn),pole:pole?V(pole[0]*s,pole[1],pole[2]):V(.6*s,.1,-1)}),leg:(h,s)=>leg(h,s)});P=P.clone().add(V(0,S0[0]-out.L.S.y,S0[1]-out.L.S.z))}return P}
// kick-up: u 0 = hands down, feet on the floor .. 1 = the finished handstand. fin(H,s) gives the final leg
export function kickUp(u,{S1,p1,gx,turn,fin,neck=0,head=0}){const e=ss(0,.92,u),p=lerp(112,p1,ss(.08,.9,u)),S0=[lerp(5.05,S1[0],ss(0,.7,u))+.12*Math.sin(Math.PI*e),lerp(.55,S1[1],ss(.1,.95,u))],w=ss(.80,1,u);
 return inv({S0,p,gx,turn,neck:lerp(-12,neck,e),head:lerp(-10,head,e),clav:{e:lerp(8,16,e),p:2},pole:[.6,.1,-1],leg:(H,s)=>{const f=fin(H,s);let o;
  // right leg swings first, left leg pushes off and follows
  if(s<0){const la=lerp(24,f.la,ss(.04,.80,u)),q=legDir(H,la,lerp(7.6,LL,ss(0,.3,u)),f.x*1.0,lerp(8,38,ss(0,.35,u)));if(q.A.y<1.7&&u<.3){const t=toe(V(f.x,.71,-8.6),s,46,-4),k=ss(.02,.22,u);q.A=t.A.clone().lerp(q.A,k);q.foot=t.foot.clone().slerp(q.foot,k);q.pole=V(0,-.5,1).lerp(q.pole,k)}o=q}
  else{const k=ss(.30,.52,u),la=lerp(14,f.la,ss(.30,.98,u)),q=legDir(H,la,lerp(6.4,LL,ss(.42,.9,u)),f.x,lerp(20,38,ss(.35,.6,u))),t=toe(V(f.x,.71,-5.3),s,lerp(6,58,ss(.05,.42,u)),4);o={A:t.A.clone().lerp(q.A,k),foot:t.foot.clone().slerp(q.foot,k),pole:V(.05,-.1,1).lerp(q.pole,k)}}
  return w>0?{A:o.A.lerp(f.A,w),foot:o.foot.clone().slerp(f.foot,w),pole:o.pole.lerp(f.pole,w)}:o}})}
// legs up along a wall whose face is at z = W: heels rest on it
export const wallLeg=(W,x=.75)=>(H,s)=>{const az=W-.84,dz=az-H.z,y=Math.sqrt(LL*LL-dz*dz),la=180+Math.atan2(dz,y)/D;return {...legDir(H,la,LL,x*s,40),la,x:x*s}};
export const freeLeg=(la,x=.62,pf=52)=>(H,s)=>({...legDir(H,la,LL,x*s,pf),la,x:x*s});
export function wall(W,w=10,h=21.5){add(box(w,h,.5,.05),new THREE.MeshStandardMaterial({color:'#4a4740',roughness:.95}),V(0,h/2,W+.25))}
