import {start,pose,V,D,lerp,palm,box,add,steel,vinyl,rot} from './_a_press.js';
import * as VA from './_va.js';
const Y=4.4,Y2=4.1,ZB=-1.5,Z2=9.0;
for(const [z,y] of [[ZB,Y],[Z2,Y2]]){add(box(9,.55,2.7,.24),vinyl(),V(0,y-.275,z));add(box(7.4,.5,.7),steel,V(0,y-.8,z));for(const s of [1,-1]){add(box(.6,y-1,.6),steel,V(3.2*s,(y-1)/2+.25,z));add(box(.7,.42,3.2),steel,V(3.2*s,.24,z))}}
// heels on the second bench, legs almost straight. setup: hips held in front of the bench, feet stepped up one after the other. mistake: too deep, shoulders roll forward and up
start({primary:'triceps',secondary:['chest','front_delts'],first:'lower',cam:[30,10,-13],cam2:[31,11,15],setup:{cam:[31,11,15]},fault:{red:['shoulders'],cam:[34,7,4]},follow:0,rects:[[3.2,ZB,.7,3.2],[-3.2,ZB,.7,3.2],[3.2,Z2,.7,3.2],[-3.2,Z2,.7,3.2],[0,1.4,3,2.5]],update(r,M){const x=M.bad,j=1-M.set;
 const w=VA.ss(.62,1,j),ft=s=>s>0?VA.ss(.32,.62,j):VA.ss(.02,.34,j);pose({pelvis:V(0,lerp(4.15,2.45,r)+1.08*w-.95*x*r,lerp(1.25,1.45,r)-1.5*w+.1*x),pitch:lerp(-6,-3,r)+13*w,spine:24*w+10*x,neck:3+6*w+8*x,clav:{e:lerp(-3,8,r)-5*w+15*x,p:17*x},arm:(S,s)=>({...VA.edge(palm(2.35,-.55,s,-6,Y),s,w,Y),curl:.12+.1*w,pole:V(s*(.25+.35*x),0,-1)}),
  leg:(H,s)=>{const f=ft(s),y=VA.ss(.45,1,f),z=VA.ss(0,.7,f);return {A:V(1.05*s,lerp(Y2+.42,.84,y)+.55*Math.sin(Math.PI*f),lerp(8.75,5.2,z)),foot:rot(V(1,0,0),lerp(-68,0,VA.ss(.3,1,f))),pole:V(.05*s,1,.3)}}})}});
