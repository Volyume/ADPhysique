import {start,pose,V,D,lerp,onBench,legsBench,dumbbell,along,VA} from './_wH.js';
const b=onBench(32),db=dumbbell({r:.74,w:.78,h:1.45});
start({primary:'chest',secondary:['back'],first:'lower',cam:[30,10,14],cam2:[-29,13,17],setup:{cam:[-29,13,17]},fault:{red:['elbows','triceps'],cam:[32,8,4]},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set,L=VA.lie(j,b.P,b.pt,{inc:32,up:16});
 const p=(lerp(80,149,r)-10*j-20*x)*D,R=5.58-1.9*VA.ss(0,.8,j)-1.75*x,a=V(0,Math.sin(p),Math.cos(p)),k=V(0,-Math.cos(p),Math.sin(p));let S0;
 pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-15+L.nk,head:3,thumb:{L:0,R:0},clav:{e:lerp(2,12,r),p:lerp(9,2,r)},
  arm:(S,s)=>{S0=V(0,S.y+.5*x,S.z);return {G:S0.clone().addScaledVector(a,R).add(V(.44*s,0,0)),f:V(-.82*s,0,0).addScaledVector(a,.57),k,curl:.22,pole:V(s,0,0).addScaledVector(k,.3)}},leg:legsBench(3.3)});
 along(db,S0.addScaledVector(a,R+.02-.725),a)}});
