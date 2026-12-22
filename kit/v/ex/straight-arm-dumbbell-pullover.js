import {start,pose,V,D,lerp,bench,dumbbell,along} from './_b_pull.js';
const bn=bench({y:4.4,z0:1.0,z1:-7.5,w:2.1}),db=dumbbell({r:.78,w:.8,h:1.45});
start({primary:'back',secondary:['chest'],first:'lower',cam:[31,6,-8],cam2:[-30,10,10],setup:{cam:[31,8,8]},fault:{red:['elbows','triceps']},rects:bn.rects,update(r,m){const b=m.bad,q=1-m.set;
 const p=(lerp(88,177,r)-56*b)*D,R=5.62-2.5*q-1.7*b,a=V(0,Math.sin(p),Math.cos(p)),k=V(0,-Math.cos(p),Math.sin(p));let S0;
 pose({pelvis:V(0,5.6,0),pitch:-90,neck:4,clav:{e:lerp(2,14,r),p:lerp(9,2,r)},
  arm:(S,s)=>{S0=V(0,S.y+.85*b,S.z);return {G:S0.clone().addScaledVector(a,R).add(V(.44*s,0,0)),f:V(-.82*s,0,0).addScaledVector(a,.57),k,curl:.22,pole:V(s,0,.7*q).addScaledVector(k,.3-.3*q)}},
  leg:(H,s)=>({A:V(2.2*s,.71,2.9),pole:V(.3*s,1,.7)})});
 along(db,S0.addScaledVector(a,R+.02-.725),a)}});
