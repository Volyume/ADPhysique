import {rot,start,pose,V,D,lerp,barbell,highbench,proneLegs} from './_b_pull.js';
const TOP=7.6,b=highbench({top:TOP}),PY=TOP+1.17,bar=barbell({plates:[[1.75,.42]],half:9,grip:6.3});
start({primary:'back',secondary:['biceps'],cam:[20,17,-27],cam2:[-26,10,-22],setup:{cam:[33,9,8]},fault:{red:['hips','lower_back']},rects:b.rects,update(r,m){const b=m.bad,q=1-m.set;let G;
 pose({pelvis:V(0,PY,0),pitch:90,spine:-26*q-14*b,neck:-7-4*q,head:-5,clav:{e:lerp(1,-2,r),p:lerp(8,-13,r)},
  arm:(S,s)=>{G=V(0,lerp(S.y-5.9,TOP-.8,r),lerp(S.z,3.55,r)+.4*r*(1-r));return {G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(.5*s,lerp(.1,.7,r),-1)}},
  leg:(h,s)=>({A:V(1.0*s,PY-.25+4.0*b,-7.8+1.9*b),pole:V(0,-1,-.6*b),foot:rot(V(1,0,0),158+42*b)})});
 bar.position.set(0,G.y,G.z)}});
