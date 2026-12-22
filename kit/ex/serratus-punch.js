import {start,pose,V,lerp,rot,tower,pulley,box,add,steel,handles} from './_g_press.js';
import {handOnHip} from './_f_glutes_core_neck.js';
const X=3.7,Z=-9.4,PY=9.7,tw=tower({x:X,z:Z,h:17,travel:4.4}),T=V(X,PY,Z+1.55),h=handles(()=>T,['L']);pulley(V(X,PY,Z+1.15));for(const s of [1,-1])add(box(.16,.5,1.5),steel,V(X+.24*s,PY,Z+.7));add(box(3.3,.6,.5),steel,V(X,PY,Z+.5));
const H=V(0,8.38,0);
start({primary:'abs',secondary:['front_delts'],first:'lift',cam:[33,6,13],rects:tw.rects,update(r){
 pose({pelvis:H,pitch:3,neck:-2,thumb:{R:0},clav:{L:{e:lerp(0,3,r),p:lerp(-16,24,r)},R:{e:-1}},
  arm:(S,s)=>s>0?{G:S.clone().add(V(lerp(-.15,-.35,r),-.12,5.97)),k:V(-.35,1,0),pole:V(.7,-1,0)}:handOnHip(H,s,3),
  leg:(q,s)=>s>0?{A:V(1.35,.98,-2.0),foot:rot(V(0,1,0),12).multiply(rot(V(1,0,0),10)),pole:V(.15,0,1)}:{A:V(-1.3,.71,1.7),pole:V(-.1,0,1)}});
 h();tw.set(.35*r)}});
