import {start,V,lerp,ss,plank,toes,out,DIM} from './_a_press.js';
import {pose,fk} from './_e_arms.js';
import {breath} from './_j_arms_core.js';
const T=V(0,.12,-8.4),A=(S,s)=>{const e=V(2.2*s,.5,4.95);return fk(S,s,{u:e.sub(S),fa:V(-.14*s,-.05,1),g:176,curl:.1})};
// same hands and toes, hips moved by dy and shoulders drawn back by dz
function bent(B,dy,dz,spine,neck){const S0=out.L.S.clone();S0.z+=dz;S0.y-=dz*dz/5.2;const P=B.P.clone();P.y+=dy;P.z+=dz;let pt=B.pt;
 for(let i=0;i<14;i++){pose({pelvis:P,pitch:pt,spine,neck:-10+neck,head:-4,clav:{p:6},arm:A,leg:(H,s)=>{const t=toes(V(T.x+s*.95,T.y,T.z),62,s);return {A:t.A,foot:t.foot,pole:V(.05*s,-1,0)}}});pt+=(out.L.S.y-S0.y)*9;P.z+=S0.z-out.L.S.z}}
// mistake: hips sag, back to straight, hips pike up, back to straight
const wrong=u=>u<.18?[0,ss(.02,.18,u),1]:u<.32?[0,1,1]:u<.44?[0,1-ss(.32,.44,u),1]:u<.48?[0,0,0]:u<.62?[0,ss(.48,.62,u),-1]:u<.74?[0,1,-1]:u<.88?[0,1-ss(.74,.88,u),-1]:[0,0,0];
start({primary:'abs',secondary:[],cam:[26,.6,21],cam2:[-30,5,12],setup:{cam:[26,.6,21]},fault:{red:['lower_back','hips'],cam:[34,4,4],phase:wrong},phase:breath,rects:[[2.1,6.5,1,3.8],[-2.1,6.5,1,3.8],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,m){const b=m.bad,q=1-m.set;
 const B=plank({toe:T,sh:3.1+.05*r,phi:62,neck:-10,head:-4,clav:{p:6},arm:A});
 if(q)bent(B,.3*q,-.75*q,6*q,8*q);else if(b)m.f>0?bent(B,-1.25*b,-.25*b,-30*b,6*b):bent(B,1.9*b,-.6*b,20*b,10*b)}});
