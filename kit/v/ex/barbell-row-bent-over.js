import {hinge,start,pose,V,D,lerp,barbell,DIM,trunk,front} from './_h_pull.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3});
start({primary:'back',secondary:['biceps','rear_delts'],cam:[27,14,-22],cam2:[-28,8,-20],setup:{cam:[33,8,-10]},fault:{red:['traps','lower_back']},update(r,m){const b=m.bad,q=1-m.set;
 const {H,p}=hinge(36,9,62,b,q),T=H.clone().addScaledVector(trunk(p),2.95-1.75*b).addScaledVector(front(p),1.38+.1*b);let G;
 pose({pelvis:H,pitch:p,neck:-10*(1-q),head:-8*(1-q)*(1-b),clav:{e:lerp(0,-2,r)+16*b,p:lerp(5,-13,r)*(1-.8*b)},
  arm:(S,s)=>{const s0=V(0,S.y-5.8+.1*q,S.z+.05+1.25*q);G=s0.lerp(T,r);G.z+=.12*4*r*(1-r);return {G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(.55*s,lerp(.1,.7,r),-1)}},
  leg:(h,s)=>({A:V(1.4*s,.71,0),pole:V(.12*s,0,1)})});
 bar.position.set(0,G.y,G.z)}});
