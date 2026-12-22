import {keepAmber} from './_vf.js';keepAmber({13:.4});
import {start,rackQ,pose,V,lerp,rot,kbell,press,onArm,relaxedOut,toe} from './_l_kb.js';
const kb=kbell(),q=toe(V(1.05,.71,0),1,74,2),zr=-4.3-q.A.z;
start({primary:'front_delts',secondary:['triceps','abs'],first:'lift',cam:[21,4,31],cam2:[-26,5,25],setup:{cam:[-26,5,25]},fault:{red:['abs','lower_back'],cam:[3,4,36]},rects:[[1.05,-1.6,1.1,4.4]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(.45*b,3.86-.02*b,0),pitch:0,side:27*b,spine:20*q,neck:10*q,clav:{L:{e:lerp(0,15,r),p:lerp(3,0,r)},R:{e:-2}},arm:(S,s)=>s>0?press(S,s,r,{o:rackQ(q)}):relaxedOut(S,s,20),
  leg:(H,s)=>s>0?{...toe(V(1.05,.71,zr),1,74,2),pole:V(0,-.4,1)}:{A:V(-1.2,.71,3.55),pole:V(-.08,1,.6),foot:rot(V(0,1,0),-4)}});onArm(kb,'L')}});
