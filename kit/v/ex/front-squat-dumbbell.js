import {start,V,lerp,sq,dumbbell,along,at,dirOf,out} from './_wI.js';
const db=[dumbbell(),dumbbell()];
// one end of each dumbbell rests on the front of the shoulder, elbows up in front
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,6,24],cam2:[-28,6,18],setup:{cam:[27,6,24]},fault:{red:['elbows','upper_back'],cam:[30,6,16]},update(r,m){const b=m.bad,q=1-m.set,w=Math.max(b,.75*q);
 sq(r,m,{x:1.85,yaw:17,kp:.4,sh:[1,35],th:[3,97],p:[1,13],slo:.6,dp:14*b,dth:-8*b,spine:20*b,nk:-6*b,clav:{e:2,p:11},arm:(S,s)=>({G:at(V(lerp(2.35,2.0,w)*s,6.66-1.45*w,1.75+.45*w)),k:dirOf(V(-.10*s,.16-.30*w,-1)),pole:dirOf(V(.30*s,-.22-1.1*w,1.0-.95*w))})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
