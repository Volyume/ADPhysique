import {start,pose,V,D,lerp,ss,reachY,pairDB,uprightBench,seatLegs} from './_g_press.js';
const b=uprightBench(4.5,6),db=pairDB();
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[13,5,35],rects:b.rects,update(r){const q=ss(.05,.85,r),t=q*180*D,b1=Math.sin(Math.PI*r);
 pose({pelvis:V(0,5.4,-.1),pitch:-5,neck:4,clav:{e:lerp(1,17,r),p:lerp(4,0,r)},
  arm:(S,s)=>({G:V(s*(lerp(1.65,2.7,r)+1.2*b1),lerp(12.1,S.y+reachY(.53,-.2-S.z),r),lerp(1.95,-.2,r)),k:V(s*Math.cos(t),0,-Math.sin(t)+.12*q),pole:V(s*lerp(.25,1,ss(0,.5,r)),lerp(-1,-.45,r),lerp(1.0,.35,r))}),leg:seatLegs()});db()}});
