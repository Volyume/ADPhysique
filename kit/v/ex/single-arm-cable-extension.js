import {start,pose,V,lerp,rot,dir,fk,tower,pulley,box,add,steel,handles} from './_g_press.js';
import {handOnHip} from './_f_glutes_core_neck.js';
import * as VA from './_va.js';
const X=1.7,Z=-9.4,tw=tower({x:X,z:Z,h:17,travel:4.4}),T=V(X,1.95,-7.7),h=handles(()=>T,['L']);pulley(V(X,1.6,-7.9));for(const s of [1,-1])add(box(.16,.5,1.4),steel,V(X+.24*s,1.5,-8.4));add(box(3.3,.6,.5),steel,V(X,1.5,-8.95));
const H=V(0,8.35,.1);
start({primary:'triceps',secondary:[],first:'lift',cam:[33,6,9],cam2:[-20,9,-31],setup:{cam:[33,6,9]},fault:{red:['elbows'],cam:[17,7,32]},follow:0,rects:tw.rects,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:H,pitch:7,spine:7*j,neck:0,head:0,thumb:{R:0},clav:{L:{e:16,p:4},R:{e:-1}},
  arm:(S,s)=>s>0?fk(S,s,{u:dir(s,167-38*j,-.03+.5*j+.72*x),fa:dir(s,lerp(293,176,r),lerp(-.18,-.01,r)-.25*x),g:180}):(()=>{const o=handOnHip(H,s,7);return x>0?{...o,pole:o.pole.clone().lerp(V(0,.1,-1),Math.min(1,x*1.6))}:o})(),
  leg:(q,s)=>({A:V(1.15*s,.71,s<0?1.6:-1.3),pole:V(.1*s,0,1)})});h();tw.set(r)}});
