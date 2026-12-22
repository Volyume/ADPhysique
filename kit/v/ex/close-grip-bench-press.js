import {start,pose,V,lerp,onBench,legsBench,barbell,box,add,rod,steel,chrome} from './_a_press.js';
import * as VA from './_va.js';
const b=onBench(0),bar=barbell({plates:[[1.6,.45]],half:9});
for(const s of [1,-1]){add(box(.55,9.6,.55),steel,V(4.6*s,4.8,-7.2));add(box(.7,.42,4.2),steel,V(4.6*s,.24,-7.2));rod(V(4.6*s,8.9,-6.9),V(4.6*s,8.9,-6.2),.13,chrome);rod(V(4.6*s,8.9,-6.2),V(4.6*s,9.5,-6.1),.13,chrome)}
rod(V(-4.6,.9,-7.9),V(4.6,.9,-7.9),.2,steel);
start({primary:'triceps',secondary:['chest','front_delts'],first:'lower',cam:[27,8,23],cam2:[-27,11,21],setup:{cam:[-27,14,21]},fault:{red:['elbows','shoulders'],cam:[14,24,23]},follow:0,rects:[...b.rects,[4.6,-7.2,.7,4.2],[-4.6,-7.2,.7,4.2]],update(r,M){const x=M.bad,j=1-M.set;
 const G=VA.rackPos(j,V(0,lerp(11.4,6.95,r),lerp(-5.3,-3.35,r)-.6*x),9.17,-6.5);
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:-5},arm:(S,s)=>VA.grab({G:V(2.0*s,G.y,G.z),k:V(-s,0,0),pole:V(s*(.35+1.6*x),-1+.5*x,1-.9*x)},s,j,V(2.5,8.0,-3.9),V(0,-.5,-.3),VA.RK),leg:legsBench()});bar.position.copy(G)}});
