import {start,pose,V,D,lerp,ss,barbell,hipAt,stand,trunk,front} from './_h_pull.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3}),P=80;
// two reps from a dead stop on the floor: fast up, controlled down, pause
const ph=t=>{for(const t0 of [.25,2.45]){const u=t-t0;if(u>0&&u<1.95)return u<.6?ss(0,.6,u):u<.75?1:1-ss(0,1.15,u-.75)}return 0};
start({primary:'back',secondary:['biceps'],cam:[27,15,-22],phase:ph,samples:[0,.33,.66,1],update(r){
 const H=hipAt(53,4),T=H.clone().addScaledVector(trunk(P),3.35).addScaledVector(front(P),1.36);let G;
 pose({pelvis:H,pitch:P,neck:-14,head:-10,clav:{e:lerp(0,-2,r),p:lerp(7,-13,r)},
  arm:(S,s)=>{G=V(0,lerp(2.25,T.y,r),lerp(2.45,T.z,r)+.55*4*r*(1-r));return {G:V(2.85*s,G.y,G.z),k:V(-s,0,0),pole:V(.6*s,lerp(.1,.7,r),-1)}},leg:stand(1.45,8)});
 bar.position.set(0,G.y,G.z)}});
