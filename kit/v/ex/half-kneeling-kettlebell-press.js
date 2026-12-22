import {start,pose,V,lerp,rot,kbell,press,onArm,relaxedOut,toe} from './_l_kb.js';
const kb=kbell(),q=toe(V(1.05,.71,0),1,74,2),zr=-4.3-q.A.z;
start({primary:'front_delts',secondary:['triceps','abs'],first:'lift',cam:[21,4,31],rects:[[1.05,-1.6,1.1,4.4]],update(r){
 pose({pelvis:V(0,3.86,0),pitch:0,clav:{L:{e:lerp(0,15,r),p:lerp(3,0,r)},R:{e:-2}},arm:(S,s)=>s>0?press(S,s,r):relaxedOut(S,s,20),
  leg:(H,s)=>s>0?{...toe(V(1.05,.71,zr),1,74,2),pole:V(0,-.4,1)}:{A:V(-1.2,.71,3.55),pole:V(-.08,1,.6),foot:rot(V(0,1,0),-4)}});onArm(kb,'L')}});
