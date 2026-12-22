import {start,pose,V,D,lerp,palm,box,add,steel,vinyl,rot} from './_a_press.js';
import * as VA from './_va.js';
const Y=4.4,ZB=-1.5;
add(box(9,.55,2.7,.24),vinyl(),V(0,Y-.275,ZB));add(box(7.4,.5,.7),steel,V(0,Y-.8,ZB));
for(const s of [1,-1]){add(box(.6,Y-1,.6),steel,V(3.2*s,(Y-1)/2+.25,ZB));add(box(.7,.42,3.2),steel,V(3.2*s,.24,ZB))}
let first=1;const fs=[1,-1].map(s=>VA.movingShadow([[1.05*s,8.35,1.05,2.6],[s,7.5,.9,1.2]]));
start({primary:'triceps',secondary:['chest','front_delts'],first:'lower',cam:[30,10,-13],cam2:[32,10,14],setup:{cam:[32,10,14]},fault:{red:['elbows'],cam:[18,17,-25]},follow:0,rects:[[3.2,ZB,.7,3.2],[-3.2,ZB,.7,3.2],[0,1,3,2.5]],update(r,M){const x=M.bad,j=1-M.set;
 const w=VA.ss(.42,1,j),ft=s=>s>0?VA.ss(0,.24,j):VA.ss(.2,.44,j);pose({pelvis:V(0,lerp(4.05,2.2,r)+1.18*w,lerp(1.25,1.45,r)-1.5*w),pitch:lerp(-6,-3,r)+13*w,spine:24*w,neck:3+6*w,clav:{e:lerp(-3,9,r)-5*w},arm:(S,s)=>({...VA.edge(palm(2.35,-.55,s,-6,Y),s,w,Y),curl:.12+.1*w,pole:V(s*(.25+1.5*x),.25*x,-1+.9*x)}),
  leg:(H,s)=>({A:V(1.05*s,.84+(first?.7:0)-.13*ft(s)+.7*Math.sin(Math.PI*ft(s)),7.8-2.3*ft(s)),foot:rot(V(1,0,0),-28*(1-ft(s))),pole:V(.05*s,1,.3)})});first=0;fs.forEach((o,i)=>o.position.z=-2.3*ft(i?-1:1))}});
