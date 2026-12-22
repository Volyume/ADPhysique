import {flyX,V,D,DIM,lerp,layY,headRest} from './_wH.js';
const P=V(0,layY(-90),0),h=headRest(P,-90),acos=v=>Math.acos(v)/D;
// the arms open until the upper arms lie on the floor
flyX({b:{P,pt:-90,rects:[[0,-2.6,3.4,6.2],[0,-6.7,1.5,2.2]]},th:(S,r)=>lerp(3,acos(Math.max(-1,(.54-S.y)/DIM.LUP)),r),bend:28,badBend:62,neck:h.neck,head:h.head,nk:26,up:44,leg:(q,s)=>({A:V(1.5*s,.71,4.6),pole:V(.15*s,1,.4)}),cam:[21,17,24],cam2:[-24,15,21],fault:{red:['elbows','triceps']}});
