import {start,pose,V,lerp,dir,fk,onBench,legsBench,barbell,holdBar,box,add,rod,steel,chrome} from './_g_press.js';
const b=onBench(0),bar=barbell({plates:[[1.6,.45]],half:9}),Z=-8.3;
for(const s of [1,-1]){add(box(.55,9.6,.55),steel,V(4.6*s,4.8,Z));add(box(.7,.42,4.2),steel,V(4.6*s,.24,Z));rod(V(4.6*s,8.9,Z+.3),V(4.6*s,8.9,Z+1),.13,chrome);rod(V(4.6*s,8.9,Z+1),V(4.6*s,9.5,Z+1.1),.13,chrome)}
rod(V(-4.6,.9,Z-.7),V(4.6,.9,Z-.7),.2,steel);
start({primary:'triceps',secondary:['chest'],first:'lower',cam:[30,9,17],rects:[...b.rects,[4.6,Z,.7,4.2],[-4.6,Z,.7,4.2]],update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-2,p:lerp(3,-3,r)},leg:legsBench(),
  arm:(S,s)=>fk(S,s,{u:dir(s,lerp(176,110,r),.04),fa:dir(s,lerp(186,247,r),.0),g:180,gx:2.2})});holdBar(bar)}});
