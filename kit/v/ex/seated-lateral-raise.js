import {ss,start,pose,V,lerp,rot,dumbbell,along,out,side,bench} from './_c_squat_hinge.js';
const db=[dumbbell(),dumbbell()],bn=bench({y:4.45,z0:1.35,z1:-6.4});
start({primary:'side_delts',secondary:[],cam:[16,6,36],cam2:[-20,6,34],setup:{cam:[-20,6,34]},fault:{mode:'redo',red:['lower_back','hips'],cam:[34,6,-8]},rects:bn.rects,update(r,m){const b=m.bad,q=1-m.set,f=m.f||0,sw=f*(17*Math.sin(Math.PI*Math.min(1,r/.4))*(r<.4?1:0)-19*ss(.2,.75,r));
 pose({pelvis:V(0,5.3,0),pitch:2+sw-4*q,spine:22*q+sw*.35,neck:12*q-sw*.5,head:6*q,clav:{e:lerp(-1,4,r)+5*b,p:8*q},arm:(S,s)=>side(S,s,lerp(10,88,r),{soft:.34}),
  leg:(h,s)=>({A:V(1.75*s,.71,3.1),pole:V(.2*s,1,.8),foot:rot(V(0,1,0),10*s)})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
