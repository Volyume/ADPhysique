import {start,pose,V,D,lerp,ss,rot,out,DIM,palm,armFK,dir,legFK,openHands} from './_wD2.js';
import {thumbFlat} from './_wD.js';
const K=V(0,.62,0),HY=.62+DIM.LT-.02,Z=5.25,X=V(1,0,0);let S0=null;
const knees=(H,s)=>({A:V(1.0*s,.66,K.z-DIM.LS+.02),pole:V(0,-1,.35),foot:rot(X,163)});
start({primary:'abs',secondary:['glutes','back'],cam:[29,8,15],cam2:[-29,9,13],setup:{cam:[29,8,15]},fault:{red:['hips','lower_back'],cam:[19,13,-26]},follow:0,rects:[[0,-2.3,3.2,4.6],[2.1,Z+.4,1,1.8],[-2.1,Z+.4,1,1.8]],samples:[0,.5,1,-.5,-1],views:[0,1,-1],
 phase:t=>{t-=.1;const h=2.28,c=t<h?1:-1;if(t<=0||t>=2*h)return 0;if(c<0)t-=h;return c*(t<.85?ss(0,.85,t):t<1.3?1:1-ss(1.3,2.25,t))},
 update(r,m){const b=m.bad,q=1-m.set,c=Math.sign(r)||1,a=Math.abs(r),ro=-c*27*b,sh=(1-q)*.0;let H=V(0,HY-.02+.12*b,-1.7*q),pt=78;
 const tg=V(0,5.2-.5*q,Z-1.5*q);
 for(let i=0;i<14;i++){pose({pelvis:H,pitch:pt,roll:ro+c*2.5*a*(1-b),twist:-ro*.95,spine:-4-5*b+14*q,neck:-12+6*q,head:-6,...openHands,clav:{p:6},
  arm:(S,s)=>{const w=Math.max(0,c*s*a),P={...palm(2.1,Z,s,4),pole:V(s*.8,.1,-1)};if(w<=0)return P;const F=armFK(S,s,{u:dir(s,lerp(0,97,ss(0,1,w)),.03),fa:dir(s,lerp(lerp(0,50,w),101,w),-.04),g:lerp(176,95,w),curl:.08,gp:.1}),u=ss(0,.35,w);return {G:P.G.clone().lerp(F.G,u),f:P.f.clone().lerp(F.f,u).normalize(),k:P.k.clone().lerp(F.k,u).normalize(),pole:P.pole.clone().normalize().lerp(F.pole.clone().normalize(),u),curl:lerp(-.17,.08,u)}},
  leg:(h,s)=>{const w=Math.max(0,-c*s*a),k0=knees(h,s);if(w<=0)return k0;const th=lerp(0,-84-7*b,w),kn=lerp(90,3,ss(.05,1,w)),g=legFK(h,s,th,kn,lerp(0,1+12*b,w),lerp(0,12,w)),u=ss(0,.25,w);return {A:k0.A.clone().lerp(g.A,u),pole:k0.pole.clone().normalize().lerp(g.pole,u),foot:k0.foot.clone().slerp(g.foot,u)}}});
  const S=out.L.S.clone().add(out.R.S).multiplyScalar(.5);pt+=(S.y-tg.y)*9;tg.z&&(H.z+=q?0:(tg.z-S.z)*.0)};thumbFlat()}});
