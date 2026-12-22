import {start,V,ss,pose,lift,flatHand,bodyShadow,legMix,win,lerp,rot,Z,X,tk,dumbbell,Q} from './_wE.js';
export function frogPump({load=0,...ex}){const db=load&&dumbbell({r:.78,w:.75,h:2.0});
 start({primary:'glutes',secondary:[],setup:{cam:ex.cam},fault:load?{red:['knees'],cam:[20,21,17]}:{red:['lower_back'],cam:[31,6,3]},rects:bodyShadow,...ex,update(r,m){const b=m.bad,q=1-m.set,kn=load?b:0,T=lift(r,{top:22,arch:load?0:b}),G=T.H.clone().add(tk(.95,1.72,T.p));
  pose({pelvis:T.H,pitch:T.p,spine:T.sp+12*q,neck:T.N.neck+16*q,head:T.N.head+12*q,arm:load?(S,s)=>({G:V(.55*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.35,-.2),curl:1}):flatHand,
   leg:(h,s)=>{const w=win(q,.1,.85),o=lerp(1,.18,kn),F={A:V(1.2*s,.71,3.9),pole:V(.12*s,1,.25)},P={A:V(.73*s,lerp(.55,.66,kn),3.55),pole:V(1.0*s*o,lerp(.62,1,kn),.1),foot:rot(Z,-s*lerp(84,48,kn)).multiply(rot(X,-14))};return legMix(w,s,F,P,.12)}});
  if(db){db.position.copy(G);db.quaternion.copy(rot(X,T.p+90))}}})}
