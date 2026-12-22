import {start,pose,V,lerp,reachY,onBench,legsBench,barbell,box,add,rod,steel,chrome} from './_a_press.js';
const b=onBench(32),bar=barbell(),Z=-8.3,Y=12.4;
for(const s of [1,-1]){add(box(.55,Y+.5,.55),steel,V(4.6*s,Y/2+.25,Z));add(box(.7,.42,4.4),steel,V(4.6*s,.24,Z+.4));rod(V(4.6*s,Y,Z+.2),V(4.6*s,Y,Z+1.0),.13,chrome);rod(V(4.6*s,Y,Z+1.0),V(4.6*s,Y+.6,Z+1.1),.13,chrome)}
rod(V(-4.6,.9,Z-.6),V(4.6,.9,Z-.6),.2,steel);
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[21,19,23],rects:[...b.rects,[4.6,Z+.4,.7,4.4],[-4.6,Z+.4,.7,4.4]],update(r){let G;
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:-6},arm:(S,s)=>{G=V(0,S.y+lerp(reachY(1.33,.15),.95,r),S.z+lerp(.15,1.35,r));return {G:V(3.5*s,G.y,G.z),k:V(-s,0,0),pole:V(s*1,-1,.35)}},leg:legsBench(3.3)});
 bar.position.copy(G)}});
