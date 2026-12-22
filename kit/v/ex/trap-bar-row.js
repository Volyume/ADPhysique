import {hinge,start,pose,V,lerp,hold0,trunk,front,stand,hexbar,HX} from './_wG.js';
// hex bar with an open back: nothing behind the legs, so the handles can travel all the way to the waist
const bar=hexbar({open:true,plates:[[1.9,.42]]});
start({primary:'back',secondary:['biceps','rear_delts'],cam:[-26,14,-23],cam2:[29,9,-19],setup:{cam:[33,8,-10]},fault:{red:['lower_back','upper_back'],cam:[33,7,-9],phase:hold0},update(r,m){const b=m.bad,q=1-m.set;
 const {H,p}=hinge(38,10,60,0,q),T=H.clone().addScaledVector(trunk(p),2.2).addScaledVector(front(p),.75);let G;
 pose({pelvis:H,pitch:p-16*b,spine:52*b,neck:-10*(1-q)+4*b,head:-8*(1-q),clav:{e:lerp(0,-2,r),p:lerp(6,-13,r)+8*b},
  arm:(S,s)=>{G=V(0,S.y-5.75+.1*q,S.z-.45-.1*q).lerp(T,r);return {G:V(HX*s,G.y,G.z),k:V(0,0,1),pole:V(.3*s,lerp(.1,.7,r),-1)}},leg:stand(1.35)});
 bar.position.set(0,G.y,G.z)}});
