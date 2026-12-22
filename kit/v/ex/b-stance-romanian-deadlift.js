import {start,pose,V,D,lerp,rot,barbell,DIM,LEN,clamp,toe,ss,liveFeet} from './_i_legs.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3});
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[31,5,-17],cam2:[-30,5,-19],setup:{cam:[33,5,-9]},fault:{red:['lower_back','upper_back']},update(r,m){const w=m.bad,q=1-m.set,k=ss(.2,.9,m.set);
 const a=lerp(3,35,r)*D,b=lerp(3,3,r)*D,K=V(0,.71+DIM.LS*Math.cos(b),DIM.LS*Math.sin(b)),H=V(.25,K.y+DIM.LT*Math.cos(a)-.05,K.z-DIM.LT*Math.sin(a)),p=lerp(0,68,r);let gy=0,gz=1.2;
 pose({pelvis:H,pitch:p*(1-.36*w)-4*q,spine:52*w+18*q,neck:-p*.12+10*w+10*q,head:-p*.1+6*w+5*q,clav:{e:-3,p:8*w+6*q},arm:(S,s)=>{const G0=2.35;gz=1.2;for(let i=0;i<4;i++){gy=S.y-Math.sqrt(LEN*LEN-(S.z-gz)**2-(G0*s+.25-S.x)**2);const t=clamp((gy-K.y)/(H.y-K.y));gz=gy>K.y?lerp(K.z+.98,H.z+1.28,t):lerp(.72,K.z+.94,clamp((gy-.71)/(K.y-.71)))}
   return {G:V(G0*s+.25,gy,gz),k:V(-s,0,0),pole:V(.3*s,0,-1)}},
  leg:(h,s)=>s>0?{A:V(.95,.71,0),pole:V(.08,0,1),foot:rot(V(0,1,0),4)}:{...toe(V(-1.0,.71+.4*Math.sin(Math.PI*k),lerp(0,-2.35,k)),-1,lerp(24,30,r)*ss(0,.5,k),-6),pole:V(-.12,0,1)}});
 bar.position.set(.25,gy,gz);liveFeet()}});
