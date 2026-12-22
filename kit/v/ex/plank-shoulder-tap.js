import {start,V,lerp,ss,rot,D,line,tip,palm,openHands,pose,out} from './_wD2.js';
import {thumbFlat} from './_wD.js';
const HX=2.2,FX=1.75,T=(H,s)=>tip(V(s*FX,.12,-8.2),62,s),A=tip(V(0,.12,-8.2),62,1).A;let hz=null;
const tap=(t,a)=>{const u=t-a;return u<=0||u>=1.1?0:u<.42?ss(0,.42,u):u<.62?1:1-ss(.62,1.1,u)};
// r > 0: left hand taps the right shoulder
start({primary:'abs',secondary:['front_delts'],cam:[24,2,24],cam2:[-29,8,13],setup:{cam:[24,2,24]},follow:0,fault:{red:['hips','lower_back'],cam:[15,9,-31],phase:u=>{const t=u*4.7;return t<2.35?[tap(t,.1)-tap(t,1.2),ss(.05,.4,t)*(1-ss(1.95,2.35,t)),1]:[tap(t,2.4)-tap(t,3.55),0,0]}},samples:[0,.5,1,-.5,-1],views:[0,1,-1],
 rects:[[HX,5,1.1,2],[-HX,5,1.1,2],[FX,-7.8,.9,1],[-FX,-7.8,.9,1],[0,0,2.6,9]],phase:t=>t>=4.7?0:tap(t,.1)-tap(t,1.25)+tap(t,2.4)-tap(t,3.55),
 update(r,m){const b=m.bad,q=1-m.set,c=Math.sign(r)||1,w=Math.abs(r),ro=c*(-2.5*w-19*b*w),dx=-c*(.3*w+1.2*b*w);
  const base=z=>({neck:-12,head:-7,clav:{p:6},...openHands,leg:T,arm:(S,s)=>{const P={...palm(HX,z,s,4),pole:V(s,.2,-1)},u=Math.max(0,r*s);if(!u)return P;const O=out[s>0?'R':'L'].S,G=O.clone().add(V(s*.36,-1.0,.62)),g=ss(0,1,u);
   return {G:P.G.clone().lerp(G,g).add(V(-s*.1*Math.sin(Math.PI*g),0,.9*Math.sin(Math.PI*g)*.4)),f:P.f.clone().lerp(V(-s,.42,-.12),g).normalize(),k:P.k.clone().lerp(V(0,.35,1),g).normalize(),pole:P.pole.clone().lerp(V(s*.9,-.8,-.5),g),curl:lerp(-.17,.12,g)}}});
  if(hz==null)hz=line(A,5.1,base(5)).S.z+.12;const P=base(hz),B0=line(A,5.1,P);
  if(q||w){let H=B0.P.clone().add(V(dx,-.25*q,-.9*q-.28*b*w)),pt=B0.pt-1*q;for(let i=0;i<10;i++){pose({...P,pelvis:H,pitch:pt,roll:ro,twist:-ro*.75,spine:14*q});const S=out.L.S.clone().add(out.R.S).multiplyScalar(.5);pt+=(S.y-B0.S.y+.5*b*w)*9}}
  thumbFlat()}});
