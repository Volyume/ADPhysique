import {start,pose,V,D,lerp,pressMachine,box,add,rod,steel} from './_a_press.js';
import * as VA from './_va.js';
const REC=32,PY=17.0,PZ=-1.3,m=pressMachine({rec:REC,pivot:[PY,PZ],h0:[10.35,.1],ang:-26.5,tz:-7.4,fz:-5.9,backH:8.2});
for(const s of [1,-1]){add(box(.5,PY+.2,.7),steel,V(2.55*s,(PY+.2)/2,-5.9));add(box(.5,.55,PZ+6.6),steel,V(2.55*s,PY,(PZ-5.9)/2+.1));add(box(.7,.42,2.6),steel,V(2.55*s,.24,-5.9))}
add(box(5.6,.5,.6),steel,V(0,PY,-5.9));add(box(5.1,.45,.6),steel,V(0,.8,-5.9));
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[27,5,26],cam2:[-28,8,24],setup:{cam:[-28,8,24]},fault:{red:['elbows','shoulders']},follow:0,rects:[...m.rects,[2.55,-5.9,.7,2.6],[-2.55,-5.9,.7,2.6]],update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.sit(j,V(0,5.45,.2),-REC,10,.5);pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:L.neck,head:4,clav:{e:-3,p:lerp(-7,-2,r)},arm:(S,s)=>VA.grab({G:m.handle(r,s),k:V(-s,0,0),pole:V(s*(.8+.4*x),-1+1.45*x,-.1)},s,j,V(1.6,6.4,2.4),V(.5,0,-.2),{pole:V(.5,-.2,-1)}),leg:(H,s)=>({A:V(2.0*s,.71,3.7),pole:V(.3*s,1,.8)})});m.set(r)}});
