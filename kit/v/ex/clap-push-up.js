import {start,V,lerp,ss,pu,palm,keys,liveFeet} from './_wH.js';
const Z=5,X=2.75,T=2.35,P=(t,...k)=>keys(t,k);
// r = share of one repetition: down, drive, hands off the floor and together, landing with soft elbows, back to the top
const TO=1.16,TC=1.33,TL=1.50,sh=t=>t<TO?P(t,[0,5.1],[.08,5.05],[.82,1.85],[.90,1.85],[TO,5.25]):t<TL?5.25+(6.75-5.25)*(1-((t-TC)/(TL-TC))**2):P(t,[TL,5.25],[1.74,3.7],[2.25,5.1],[T,5.1]);
const RC=[[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]];
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',reps:2,phase:t=>{const u=t%T;return t>=4.69?0:u/T},samples:[0,.2,.37,.5,.566,.65,.75,.9],views:[0,.37,.566],cam:[24,7,27],cam2:[-28,8,21],setup:{cam:[-28,8,21]},follow:0,
 fault:{red:['hips','lower_back'],cam:[35,6,12],phase:u=>{const s=u*6;if(s<1.74)return [s/T,ss(TL-.08,1.74,s),1];if(s<2.65)return [1.74/T,1,1];if(s<3.2)return [1.74/T,1-ss(2.65,3.2,s),1];if(s<3.6)return [(1.74+(s-3.2)/.4*.58)/T,0,0];const q=(s-3.62);return q<=0||q>=T?[0,0,0]:[q/T,0,0]}},
 rects:RC,update(r,M){const t=r*T,x=M.bad,j=1-M.set,h=sh(t),air=t>TO&&t<TL?1-Math.abs(t-TC)/(TC-TO):0,w=ss(0,.88,air),lw=Math.max(0,h-5.25);
  pu({kneel:j,sag:.95*x,sh:h+.75*x,phi:lerp(68,82,Math.max(0,Math.min(1,(5.1-h)/3.3))),hipUp:0,clav:{p:lerp(4,-6,Math.max(0,Math.min(1,(5.1-h)/3.3)))+8*w},arm:(S,s)=>{const o={...palm(X,Z,s,4),pole:V(s,.2,-1)};if(!(w>0))return o;
   const c={G:V(.10*s,S.y-3.7,S.z+1.1),f:V(-s*.35,-.55,.8).normalize(),k:V(0,.8,.55)};return {G:o.G.clone().lerp(c.G,w).add(V(0,lw*.5*(1-w),0)),f:o.f.clone().lerp(c.f,w).normalize(),k:o.k.clone().lerp(c.k,w).normalize(),pole:V(s,.1,-.7),curl:lerp(-.17,.05,w)}}})}});
