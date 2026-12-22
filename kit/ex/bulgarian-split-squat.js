import {start,pose,V,lerp,rot,dumbbell,along,bench,out,side,toe} from './_c_squat_hinge.js';
const db=[dumbbell(),dumbbell()],BY=4.0,bn=bench({y:BY,z0:3.6,z1:-3.6,w:2.7});bn.rotation.y=Math.PI/2;bn.position.set(0,0,-6.65);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,6,22],rects:[[2.6,-6.65,.7,3.4],[-2.5,-6.65,.7,3.4]],update(r){
 pose({pelvis:V(0,lerp(8.0,4.2,r),lerp(.9,-.35,r)),pitch:lerp(6,16,r),neck:lerp(-2,-7,r),
  arm:(S,s)=>side(S,s,10,{zf:.04,soft:.12}),
  leg:(h,s)=>s>0?{...toe(V(1.15,.71,2.2),1,0,4),pole:V(.08,.1,1)}:{A:V(-1.1,BY+lerp(.64,.44,r),-5.7),pole:V(-.05,-1,.25),foot:rot(V(1,0,0),lerp(149,159,r))}});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
