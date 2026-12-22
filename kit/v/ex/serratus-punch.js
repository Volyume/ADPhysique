import {start,pose,V,lerp,rot,tower,pulley,box,add,steel,handles} from './_g_press.js';
import {handOnHip} from './_f_glutes_core_neck.js';
import * as VA from './_va.js';
const X=3.7,Z=-9.4,PY=9.7,tw=tower({x:X,z:Z,h:17,travel:4.4}),T=V(X,PY,Z+1.55),h=handles(()=>T,['L']);pulley(V(X,PY,Z+1.15));for(const s of [1,-1])add(box(.16,.5,1.5),steel,V(X+.24*s,PY,Z+.7));add(box(3.3,.6,.5),steel,V(X,PY,Z+.5));
const H=V(0,8.38,0);
start({primary:'abs',secondary:['front_delts'],first:'lift',cam:[33,6,13],cam2:[-14,8,33],setup:{cam:[-14,8,33]},fault:{red:['elbows']},follow:0,rects:tw.rects,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:H,pitch:3,spine:8*j,neck:-2+5*j,thumb:{R:0},clav:{L:{e:lerp(0,3,r),p:lerp(-16,24-32*x,r)},R:{e:-1}},
  arm:(S,s)=>s>0?{G:S.clone().add(V(lerp(-.15,-.35,r),-.12-.35*x-.9*j,5.97-1.9*x-2.7*j)),k:V(-.35,1,0),pole:V(.7,-1,-.6*Math.max(x,j))}:handOnHip(H,s,3),
  leg:(q,s)=>s>0?{A:V(1.35,.98,-2.0),foot:rot(V(0,1,0),12).multiply(rot(V(1,0,0),10)),pole:V(.15,0,1)}:{A:V(-1.3,.71,1.7),pole:V(-.1,0,1)}});
 h();tw.set(.35*r)}});
