import {start,pose,V,D,lerp,ss,reachY,pairDB,uprightBench,seatLegs} from './_g_press.js';
import * as VA from './_va.js';
const b=uprightBench(4.5,6),db=pairDB();
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[13,5,35],cam2:[-29,7,24],setup:{cam:[-29,7,24]},fault:{red:['wrists','shoulders'],phase:VA.rush},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;const q=lerp(ss(.05,.85,r),ss(0,.16,r),x),t=q*180*D,b1=Math.sin(Math.PI*r);
 const L=VA.sit(j,V(0,5.4,-.1),-5,4);pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:L.neck,clav:{e:lerp(1,17,r),p:lerp(4,0,r)},
  arm:(S,s)=>VA.curlUp({G:V(s*(lerp(1.65,2.7,r)+1.2*b1),lerp(12.1,S.y+reachY(.53,-.2-S.z),r),lerp(1.95,-.2,r)),k:V(s*Math.cos(t),0,-Math.sin(t)+.12*q),pole:V(s*lerp(.25,1,ss(0,.5,r)),lerp(-1,-.45,r),lerp(1.0,.35,r))},s,j,V(1.9,6.85,2.7),.9),leg:seatLegs()});db()}});
