import {start,pose,V,D,lerp,barbell,DIM,trunk,front} from './_b_pull.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3});
start({primary:'back',secondary:['biceps','rear_delts'],cam:[27,14,-22],update(r){
 const a=36*D,sh=9*D,K=V(0,.71+DIM.LS*Math.cos(sh),DIM.LS*Math.sin(sh)),H=V(0,K.y+DIM.LT*Math.cos(a)-.05,K.z-DIM.LT*Math.sin(a)),p=62,T=H.clone().addScaledVector(trunk(p),2.95).addScaledVector(front(p),1.38);let G;
 pose({pelvis:H,pitch:p,neck:-10,head:-8,clav:{e:lerp(0,-2,r),p:lerp(5,-13,r)},
  arm:(S,s)=>{const s0=V(0,S.y-5.8,S.z+.05);G=s0.lerp(T,r);G.z+=.12*4*r*(1-r);return {G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(.55*s,lerp(.1,.7,r),-1)}},
  leg:(h,s)=>({A:V(1.4*s,.71,0),pole:V(.12*s,0,1)})});
 bar.position.set(0,G.y,G.z)}});
