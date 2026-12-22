import {start,pose,V,lerp,barbell,incline,toes} from './_b_pull.js';
const I=incline({a:35,y:6.4}),bar=barbell({plates:[[1.75,.42]],half:9,grip:6.3});
start({primary:'back',secondary:['biceps'],cam:[25,14,-23],cam2:[-24,9,-24],setup:{cam:[33,7,4]},fault:{red:['lower_back','upper_back']},rects:I.rects,update(r,m){const b=m.bad,q=1-m.set;const e=I.pt(2.9,1.98);let G;
 pose({pelvis:I.H,pitch:I.p-22*q-20*b,spine:-16*b,neck:-6+4*q-8*b,head:-4,clav:{e:lerp(1,-2,r),p:lerp(8,-13,r)},
  arm:(S,s)=>{G=V(0,lerp(S.y-5.9,e.y,r),lerp(S.z,e.z,r)+.6*r*(1-r));return {G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(.5*s,lerp(.1,.7,r),-1)}},leg:toes(1.4,-5.2)});
 bar.position.set(0,G.y,G.z)}});
