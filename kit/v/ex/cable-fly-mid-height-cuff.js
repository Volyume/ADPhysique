import {start,pose,V,lerp,rot,columns,wristCuffs,sweep} from './_g_press.js';
import * as VA from './_va.js';
const c=columns({X:10.5,Z:-1.6,py:12.4,H:17.8}),h=wristCuffs(c.P),arm=sweep(V(.93,-.10,.02),V(-.27,-.16,.95),5.6);
start({primary:'chest',secondary:[],first:'lift',cam:[11,9,36],cam2:[-25,10,26],setup:{cam:[-25,10,26]},fault:{red:['elbows','biceps']},follow:0,rects:c.rects,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.28,-.2-.5*j),pitch:8-7*j,spine:4*j,neck:-3,clav:{e:lerp(-1,-1,r),p:lerp(-8,7,r)},thumb:{L:0,R:0},arm:(S,s)=>({...arm(S,s,r,-.25,1-.24*j-.34*x),curl:.32}),
  leg:(q,s)=>s>0?{A:V(1.3,.71,1.7),pole:V(.12,0,1)}:{A:V(-1.35,.98,-2.4),foot:rot(V(0,1,0),-12).multiply(rot(V(1,0,0),10)),pole:V(-.15,0,1)}});
 h();c.set(r)}});
