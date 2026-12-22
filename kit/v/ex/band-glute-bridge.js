import {start,V,ss,pose,lift,flatHand,bodyShadow,legMix,win,loopBand,thighBand,lerp} from './_wE.js';
const bd=loopBand(.62);
start({primary:'glutes',secondary:['hamstrings'],cam:[30,7,15],cam2:[31,9,-13],setup:{cam:[30,9,13]},fault:{red:['knees'],cam:[20,22,17]},rects:bodyShadow,update(r,m){const b=m.bad,q=1-m.set,T=lift(r,{top:26});
 pose({pelvis:T.H,pitch:T.p,spine:14*q,neck:T.N.neck+18*q,head:T.N.head+14*q,arm:flatHand,leg:(h,s)=>{const o=lerp(.12,.40,ss(0,.6,r))-.95*b;return legMix(s>0?win(q,.05,.45):win(q,.4,.8),s,{A:V(1.35*s,.71,5.6),pole:V(.05*s,1,.25)},{A:V(1.5*s,.71,3.35),pole:V(o*s,1,.25)},.6)}});thighBand(bd,.72,.70)}});
