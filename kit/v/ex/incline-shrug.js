import {start,pose,V,lerp,dumbbell,dbPut,LEN,drop} from './_wN.js';
import {incline,toes} from './_b_pull.js';
// chest on the pad, arms hang straight down; only the shoulder blades move. mistake: the elbows bend and row the weights
const I=incline({a:46,y:7.2,hi:4.6}),db=[dumbbell({r:.66,w:.8}),dumbbell({r:.66,w:.8})];
start({primary:'traps',cam:[-20,15,-27],cam2:[25,9,-23],setup:{cam:[-33,7,4]},fault:{red:['elbows','biceps'],cam:[32,8,-14]},rects:I.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:I.H,pitch:I.p-16*q,neck:-8+4*q,head:-6,clav:{e:lerp(-6,20,r)-14*b,p:lerp(5,-6,r)-6*b},leg:toes(1.4,-5.0),
  arm:(S,s)=>{const x=2.45*s,z=S.z+.12;return {G:V(x+.5*b*s,drop(S,x,z)+2.7*b,z-1.0*b),k:V(-.35*s,0,1),pole:V((.3+.5*b)*s,.5*b,-1)}}});dbPut(db)}});
