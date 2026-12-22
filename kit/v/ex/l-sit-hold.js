import {start,pose,V,D,X,Y,lerp,ss,rot,rod,add,box,steel,dark,legFK,legMix,win,HOLD,liveFeet} from './_wJ.js';
// straight arms on two low bars, legs lifted to level. mistake: shoulders creep up to the ears and the hips sink
const BY=3.6,BX=2.45;for(const s of [1,-1]){rod(V(BX*s,BY,-2.6),V(BX*s,BY,2.6),.19,dark);for(const z of [-2.1,2.1]){rod(V(BX*s,BY,z),V(BX*s,.2,z),.17,steel);add(box(1.9,.28,.6),steel,V(BX*s,.14,z))}add(box(.4,.2,4.2),steel,V(BX*s,.12,0))}
const RC=[[BX,2.1,1.9,.6],[BX,-2.1,1.9,.6],[-BX,2.1,1.9,.6],[-BX,-2.1,1.9,.6],[BX,0,.4,4.2],[-BX,0,.4,4.2]];
start({primary:'abs',secondary:['triceps'],follow:0,cam:[29,6,14],cam2:[-20,7,28],setup:{cam:[29,6,14]},...HOLD,fault:{red:['shoulders','traps'],cam:[17,5,30]},rects:RC,update(r,m){const b=m.bad,q=1-m.set,G=V(0,BY,.15);
 const H=V(0,BY+.62-1.25*b-1.2*q,-.55-.1*r-.6*q);
 pose({pelvis:H,pitch:lerp(4,6,r)+8*q+2*b,spine:lerp(2,8,r)+8*b+8*q,neck:-2+8*q-4*b,head:-2,clav:{e:lerp(-9,-11,r)+30*b+16*q,p:4},arm:(S,s)=>({G:V(BX*s,BY,.15),k:V(0,0,1),pole:V(.45*s,.05,-1)}),
  leg:(h,s)=>legMix(s>0?ss(0,.72,r):ss(.08,.8,r),s,{A:V(1.0*s,.71,3.4),pole:V(.05*s,1,.5)},legFK(h,s,91-9*b,3,-2,30),.55)});liveFeet(RC)}});
