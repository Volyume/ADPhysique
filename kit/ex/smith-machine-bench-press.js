import {start,pose,V,lerp,onBench,legsBench,barbell,box,add,rod,steel,chrome,dark} from './_g_press.js';
const b=onBench(0),BZ=-4.55,X=5.3,TOP=16.5,bar=barbell({plates:[[2.0,.45]],half:8.6,grip:6.3}),ZU=BZ-1.62;
for(const s of [1,-1]){add(box(.75,1.5,.75),dark,V(X*s,0,0),bar);add(box(.22,.5,.9),chrome,V(4.7*s,0,-.45),bar);rod(V(X*s,.5,BZ),V(X*s,TOP,BZ),.17,chrome);add(box(.65,TOP,.8),steel,V(X*s,TOP/2,ZU));add(box(.8,.5,7.4),steel,V(X*s,.26,ZU+2.0));add(box(.65,.5,2.6),steel,V(X*s,TOP,BZ-.7));
 for(let i=0;i<6;i++)rod(V(X*s,4+i*1.9,ZU+.35),V(X*s,4+i*1.9,ZU+.8),.1,chrome)}
add(box(2*X,.5,.6),steel,V(0,TOP,ZU));add(box(2*X,.5,.6),steel,V(0,.26,ZU-.9));
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[15,17,29],rects:[...b.rects,[X,ZU+2,.8,7.4],[-X,ZU+2,.8,7.4],[0,ZU-.9,10.6,.6]],update(r){
 const G=V(0,lerp(11.2,6.95,r),BZ);
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:-6},arm:(S,s)=>({G:V(3.5*s,G.y,G.z),k:V(-s,0,0),pole:V(s*1,-1,.55)}),leg:legsBench()});bar.position.copy(G)}});
