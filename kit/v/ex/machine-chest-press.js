import {start,pose,V,D,lerp,pressMachine,box,add,rod,steel} from './_a_press.js';
import * as VA from './_va.js';
const PY=17.6,PZ=2.9,m=pressMachine({pivot:[PY,PZ],h0:[9.75,1.0],ang:-29});
// overhead frame that carries the pivot shaft
for(const s of [1,-1]){add(box(.5,PY+.2,.7),steel,V(2.55*s,(PY+.2)/2,-3.6));add(box(.5,.55,PZ+4.3),steel,V(2.55*s,PY,(PZ-3.6)/2+.1));add(box(.7,.42,2.6),steel,V(2.55*s,.24,-3.6))}
add(box(5.6,.5,.6),steel,V(0,PY,-3.6));add(box(5.1,.45,.6),steel,V(0,.8,-3.6));
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[25,5,28],cam2:[-27,8,26],setup:{cam:[-27,8,26]},fault:{red:['shoulders'],cam:[30,9,20]},follow:0,rects:[...m.rects,[2.55,-3.6,.7,2.6],[-2.55,-3.6,.7,2.6]],update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.sit(j,V(0,5.38,.2),-6,4,.3);pose({pelvis:L.pelvis,pitch:L.pitch+7*x,spine:L.spine+22*x,neck:L.neck-4*x,clav:{e:-3+9*x,p:lerp(-7,-2,r)+26*x},arm:(S,s)=>VA.grab({G:m.handle(r,s),k:V(-s,0,0),pole:V(s*1,-.75+.45*x,-.3)},s,j,V(1.6,6.35,2.5),V(.5,0,-.2),{pole:V(.5,-.2,-1)}),leg:(H,s)=>({A:V(2.0*s,.71,3.5),pole:V(.3*s,1,.8)})});m.set(r)}});
