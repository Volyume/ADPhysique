import {start,pullstation,pu,legFK,V,lerp,rot} from './_wG.js';
const rects=pullstation(),X=V(1,0,0);
start({primary:'back',secondary:['biceps','abs'],cam:[24,3,-28],cam2:[31,5,16],setup:{cam:[31,5,14]},follow:0,fault:{red:['abs','hips'],cam:[28,4,-20]},rects,update(r,m){
 pu(r,{gx:2.75,m,mod:(P,{b})=>{P.pelvis.z=lerp(-.55,-.95,r)+.45*b;P.pitch=lerp(6,-3,r)-6*b;P.spine=9-7*b},
  leg:(h,s,o,{b,g})=>{const f=legFK(h,s,91-74*b,4+10*b,-2,42);if(g){f.A.lerp(V(1.0*s,.71,.05),g);f.foot=rot(X,(-87+42)*(1-g));f.pole=V(.1*s,1-g,1).normalize()}return f}})}});
