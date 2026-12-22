import {start,pose,V,lerp,dir,fk,onBench,legsBench,barbell,holdBar,box,add,rod,steel,chrome} from './_g_press.js';
import * as VA from './_va.js';
const b=onBench(0),bar=barbell({plates:[[1.6,.45]],half:9}),Z=-8.3;
for(const s of [1,-1]){add(box(.55,9.6,.55),steel,V(4.6*s,4.8,Z));add(box(.7,.42,4.2),steel,V(4.6*s,.24,Z));rod(V(4.6*s,8.9,Z+.3),V(4.6*s,8.9,Z+1),.13,chrome);rod(V(4.6*s,8.9,Z+1),V(4.6*s,9.5,Z+1.1),.13,chrome)}
rod(V(-4.6,.9,Z-.7),V(4.6,.9,Z-.7),.2,steel);
start({primary:'triceps',secondary:['chest'],first:'lower',cam:[30,9,17],cam2:[-29,12,17],setup:{cam:[-29,14,18]},fault:{red:['elbows','shoulders']},follow:0,rects:[...b.rects,[4.6,Z,.7,4.2],[-4.6,Z,.7,4.2]],update(r,M){const x=M.bad,j=1-M.set;let G;
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-2,p:lerp(3,-3,r)},leg:legsBench(),
  arm:(S,s)=>{const o=VA.mix(fk(S,s,{u:dir(s,lerp(176,110,r),.04),fa:dir(s,lerp(186,247,r),.0),g:180,gx:2.2}),{G:V(2.2*s,7.0,-4.35),k:V(-s,0,0),f:V(-.25*s,1,0),pole:V(s,-.45,.3)},x);if(!(j>0))return o;G=VA.rackPos(j,o.G,9.17,-7.6);const w=VA.ss(0,.5,j);return VA.grab({...o,G:G.clone(),f:o.f.clone().lerp(V(0,.62,-.78),w),pole:o.pole.clone().normalize().lerp(V(s*.5,-.3,1),w)},s,j,V(2.6,8.0,-3.9),V(0,-.5,-.3),{a:.5,b:1,tf:V(0,1,.05)})}});holdBar(bar);if(j>0){bar.position.set(0,G.y,G.z);if(j>=.5)bar.quaternion.identity()}}});
