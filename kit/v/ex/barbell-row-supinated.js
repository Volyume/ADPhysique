import {hinge,start,pose,V,lerp,barbell,trunk,front,stand} from './_wG.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3});
start({primary:'back',secondary:['biceps'],cam:[27,13,-22],cam2:[-29,8,-18],setup:{cam:[33,8,-10]},fault:{red:['lower_back','hips'],cam:[33,8,-10]},follow:0,update(r,m){const b=m.bad,q=1-m.set;
 const {H,p}=hinge(36,10,58,b,q,{f:[14,4,22]}),T=H.clone().addScaledVector(trunk(p),2.35).addScaledVector(front(p),1.38);let G;
 pose({pelvis:H,pitch:p,neck:-10*(1-q),head:-8*(1-q),clav:{e:lerp(0,-3,r),p:lerp(5,-13,r)},
  arm:(S,s)=>{G=V(0,S.y-5.85+.1*q,S.z+.05+1.25*q).lerp(T,r);G.z+=.12*4*r*(1-r);return {G:V(2.3*s,G.y,G.z),k:V(s,0,0),pole:V(.1*s,lerp(.1,.7,r),-1)}},leg:stand(1.3)});
 bar.position.set(0,G.y,G.z)}});
