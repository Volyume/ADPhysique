import {start,pose,V,lerp,onBench,legsBench,barbell,box,add,rod,steel,chrome,dark,tilter,reachY,VA} from './_wB.js';
const b=onBench(30),BZ=-4.15,X=5.3,TOP=17.5,bar=barbell({plates:[[2.0,.45]],half:8.6,grip:6.3}),ZU=BZ-1.62,tilt=tilter(b,30);
for(const s of [1,-1]){add(box(.75,1.5,.75),dark,V(X*s,0,0),bar);add(box(.22,.5,.9),chrome,V(4.7*s,0,-.45),bar);rod(V(X*s,.5,BZ),V(X*s,TOP,BZ),.17,chrome);add(box(.65,TOP,.8),steel,V(X*s,TOP/2,ZU));add(box(.8,.5,7.4),steel,V(X*s,.26,ZU+2.0));add(box(.65,.5,2.6),steel,V(X*s,TOP,BZ-.7));
 for(let i=0;i<6;i++)rod(V(X*s,5+i*1.9,ZU+.35),V(X*s,5+i*1.9,ZU+.8),.1,chrome)}
add(box(2*X,.5,.6),steel,V(0,TOP,ZU));add(box(2*X,.5,.6),steel,V(0,.26,ZU-.9));
const shB=VA.movingShadow(b.rects);
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[24,15,22],cam2:[-23,13,24],setup:{cam:[-23,13,24]},fault:{red:['front_delts','shoulders'],phase:VA.pre,cam:[24,12,23]},follow:0,rects:[[X,ZU+2,.8,7.4],[-X,ZU+2,.8,7.4],[0,ZU-.9,10.6,.6]],update(r,M){const x=M.bad,j=1-M.set,e=28*x,zz=-1.75*x;let G;tilt(30+e);b.g.position.z=zz;shB.position.z=zz;bar.rotation.x=-.75*VA.ss(.3,.55,j);
 pose({pelvis:b.P.clone().add(V(0,-.1*x,.25*x+zz)),pitch:b.pt+e,neck:-17+6*x,head:7,clav:{e:-3,p:-6},arm:(S,s)=>{const top=S.y+reachY(1.33,BZ-S.z,.965),bot=S.y+lerp(1.0,.75,x);G=V(0,lerp(top,bot,r)-1.0*VA.ss(0,.45,j),BZ);return VA.grab({G:V(3.5*s,G.y,G.z),k:V(-s,0,0),pole:V(s*1,-1,.35)},s,j,V(2.9,9.6,-2.2),V(0,-.5,-.3),{a:.55,b:1})},leg:legsBench(3.3+zz*.0)});bar.position.copy(G)}});
