import {start,V,lerp,pose,onBench,legsBench,smithFrame,VA} from './_wL.js';
const b=onBench(0),BZ=-3.95,f=smithFrame(BZ),bar=f.bar;
start({primary:'triceps',secondary:['chest'],first:'lower',cam:[26,8,20],cam2:[-26,9,19],setup:{cam:[-26,11,19]},follow:0,fault:{red:['elbows','shoulders'],cam:[13,25,22]},rects:[...b.rects,...f.rects],update(r,M){const x=M.bad,j=1-M.set,G=V(0,lerp(11.0,6.95,r)-1.0*VA.ss(0,.45,j),BZ);bar.rotation.x=-.75*VA.ss(.3,.55,j);
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:-5},arm:(S,s)=>VA.grab({G:V(2.0*s,G.y,G.z),k:V(-s,0,0),pole:V(s*(.35+1.6*x),-1+.5*x,1-.9*x)},s,j,V(2.5,8.0,-3.0),V(.3,-.5,.3),{a:.55,b:1}),leg:legsBench()});bar.position.copy(G)}});
