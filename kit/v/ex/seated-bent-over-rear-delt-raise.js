import {start,pose,V,D,X,lerp,ss,rot,dumbbell,dbPut,bench,out} from './_wN.js';
import {shapeArm} from './_wN7.js';
// folded over the thighs on the end of a bench. mistake: the trunk comes up and the shoulders shrug
const bn=bench({y:4.47,z0:1.0,z1:-5.2,w:2.7}),db=[0,1].map(()=>dumbbell({r:.5,w:.6,h:1.25})),T={u:[1,.05,-.06],f:[.98,.03,.20],k:[0,1,0],e:0,p:-14};
start({primary:'rear_delts',secondary:['back'],cam:[-20,14,-27],cam2:[27,9,-18],setup:{cam:[31,7,12]},fault:{red:['traps','lower_back'],cam:[31,8,-13]},rects:bn.rects,update(r,m){const b=m.bad,q=1-m.set,pt=61-34*q-36*b,sp=10-3*q,R=rot(X,pt+sp);
 pose({pelvis:V(0,5.36,.1),pitch:pt,spine:sp,neck:-12+8*q+6*b,head:-8,clav:{e:17*b,p:lerp(8,-13,r)},leg:(H,s)=>({A:V(1.0*s,.71,3.15),pole:V(.02*s,1,.7),foot:rot(V(0,1,0),3*s)}),
  arm:(S,s)=>shapeArm(S,s,T,r*(1-.12*b),R,{hang:[.17,-1,lerp(.06,.30,q)],hf:[.05,-1,lerp(.10,.5,q)]})});dbPut(db)}});
