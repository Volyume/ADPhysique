import {out,start,landmine,V,D,lerp,ss,keys,rot,X,Y,footShadows,LEN,poseT,clamp} from './_wK.js';
import {hip,toe} from './_c_squat_hinge.js';
// pivot in front, the sleeve end starts between the shins and ends at the front of the shoulders
const L=20.5,lm=landmine(20.35,L,{over:.7,pl:2,pr:1.9,back:4.0}),T=2.35,k=(t,...a)=>keys(t,a);
const gy=t=>k(t,[0,2.95],[.10,2.95],[.42,4.5],[.66,8.0],[.90,11.9],[1.2,13.0],[1.42,13.0],[1.72,9.2],[2.02,4.9],[2.26,2.95],[T,2.95]);
const sh=t=>k(t,[0,12],[.1,12],[.42,2],[.66,3],[.9,17],[1.2,10],[1.42,10],[1.72,4],[2.02,3],[2.26,12],[T,12]),th=t=>k(t,[0,80],[.1,80],[.42,48],[.66,6],[.9,28],[1.2,2],[1.42,2],[1.72,18],[2.02,50],[2.26,80],[T,80]),pt=t=>k(t,[0,67],[.1,67],[.42,53],[.66,9],[.9,12],[1.2,17],[1.42,17],[1.72,17],[2.02,52],[2.26,67],[T,67]);
const tn=t=>k(t,[0,0],[.60,0],[.88,1],[1.5,1],[1.78,0],[T,0]),hl=t=>k(t,[0,0],[.45,0],[.66,18],[.82,2],[.9,0],[T,0]);
// far version: hips and trunk stay away from the bar, arms long, then it crashes into the shoulders
const ptB=t=>k(t,[0,67],[.1,67],[.42,40],[.66,-6],[.9,-9],[1.2,-10],[1.42,6],[1.72,17],[2.02,52],[2.26,67],[T,67]),thB=t=>k(t,[0,80],[.1,80],[.42,38],[.66,6],[.9,8],[1.2,8],[1.42,2],[1.72,18],[2.02,50],[2.26,80],[T,80]),dz=t=>k(t,[0,0],[.3,-.1],[.66,-.35],[.9,-.1],[1.2,-.35],[1.42,0],[T,0]);
start({primary:'hamstrings',secondary:['glutes','back','traps'],reps:2,follow:0,phase:t=>t>=4.69?0:(t%T)/T,samples:[0,.18,.28,.38,.5],views:[0,.28,.55],cam:[30,7,-15],cam2:[26,7,20],setup:{cam:[26,7,20]},
 fault:{red:['shoulders','lower_back'],cam:[33,6,3],phase:u=>u<.16?[lerp(.05,.9,u/.16)/T,ss(.02,.12,u),1]:u<.20?[lerp(.9,1.2,(u-.16)/.04)/T,1,1]:u<.36?[1.2/T,1,1]:u<.46?[lerp(1.2,1.42,(u-.36)/.10)/T,1-ss(.36,.46,u),1]:u<.62?[lerp(1.42,T-.001,(u-.46)/.16)/T,0,0]:u<.985?[lerp(0,T-.001,(u-.62)/.365)/T,0,0]:[0,0,0]},rects:lm.rects,update(r,m){const t=(r>=1?0:r)*T,b=m.bad,q=1-m.set;
 const y=gy(t),G=V(0,y,lm.z(y));lm.aim(G);const u=tn(t),up=ss(0,1,1-q);let H=hip(sh(t),lerp(th(t),thB(t),b));H.z+=dz(t)*b;let p=lerp(pt(t),ptB(t),b);if(q>0){const H0=V(0,8.5,-.05);H=H.lerp(H0,ss(.0,1,q));p=lerp(p,2,ss(0,1,q))}
 const d=lm.dir(),k0=d.clone().negate(),a=Math.PI*u,n=V(0,1,0).addScaledVector(d,-d.y).normalize(),kk=k0.multiplyScalar(Math.cos(a)).addScaledVector(n,Math.sin(a)),h=1-ss(0,.45,q);
 const go=()=>poseT({thumb:{L:0,R:0},pelvis:H,pitch:p,spine:12*q-6*b*ss(.9,1.2,t),neck:-p*.3+6*q,head:-p*.15,clav:{e:lerp(-3,2,u)+12*Math.exp(-(((t-.68)/.12)**2))*(1-b),p:6},arm:(S,s)=>{const g=lm.at(.28*s,-.02,-.1);if(q>0){const w=1-ss(0,.9,q);const f=V(S.x+.35*s,S.y-5.8,S.z+.6);g.lerp(f,1-w);g.z+=.6*Math.sin(Math.PI*w)}return {G:g,k:kk,pole:V(lerp(.7,.42,u)*s,lerp(0,-1,u)+.8*Math.sin(Math.PI*u)*0,lerp(-1,-.12,u)),curl:lerp(.35,.8,h)}},
  leg:(h_,s)=>({...toe(V(1.85*s,.71,0),s,hl(t)*(1-b),14*s),pole:V(.27*s,.05,1)})});go();for(let i=0;i<4&&out.miss>.01;i++){H.z+=out.miss*(y>7?1.1:.4);H.y-=y>7?0:out.miss*.8;go()}footShadows()}});
