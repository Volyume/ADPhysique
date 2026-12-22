import {start,quad,quadRects,kneel,fk,legMix,win,lerp,ss,kneeShade} from './_wE.js';
// knee stays at a right angle, sole of the foot goes to the ceiling
const sh=kneeShade();
start({primary:'glutes',secondary:[],cam:[30,9,-14],cam2:[31,8,13],setup:{cam:[31,8,13]},fault:{red:['lower_back'],cam:[33,7,-3]},rects:quadRects,update(r,m){const b=m.bad,q=1-m.set;
 quad({q,b,x:-.12*r,leg:(h,s)=>s<0?kneel(s):legMix(win(q,.6,1),s,kneel(s),fk(h,1,lerp(20,-84,r)-15*b,lerp(113,90,r),2,lerp(68,0,ss(0,.55,r))),0)});sh()}});
