import {within,hinge,reach,start,pose,V,D,lerp,ss,barbell,hipAt,stand,trunk,front} from './_h_pull.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3}),P=80;
// two reps from a dead stop on the floor: fast up, controlled down, pause
const ph=t=>{for(const t0 of [.25,2.45]){const u=t-t0;if(u>0&&u<1.95)return u<.6?ss(0,.6,u):u<.75?1:1-ss(0,1.15,u-.75)}return 0};
start({primary:'back',secondary:['biceps'],cam:[27,15,-22],cam2:[-28,9,-20],setup:{cam:[33,8,-10]},fault:{red:['lower_back','hips']},phase:ph,reps:2,samples:[0,.33,.66,1],update(r,m){const b=m.bad,q=1-m.set;
 const {H,p}=hinge(53,4,P,b,q,{f:[22,3,46]}),T=H.clone().addScaledVector(trunk(p),3.35-2.0*b).addScaledVector(front(p),1.36+.2*b);let G;
 pose({pelvis:H,pitch:p,neck:-14*(1-q),head:-10*(1-q),clav:{e:lerp(0,-2,r),p:lerp(7,-13,r)*(1-.8*b)},
  arm:(S,s)=>{G=V(0,lerp(2.25,T.y,r),lerp(2.45,T.z,r)+.55*4*r*(1-r));return within(reach({G:V(2.85*s,G.y,G.z),k:V(-s,0,0),pole:V(.6*s,lerp(.1,.7,r),-1)},q,{G:V(S.x+.5*s,S.y-5.7,S.z+.6),k:V(-.3*s,0,1)}),S,q)},leg:stand(1.45,8)});
 bar.position.set(0,G.y,G.z)}});
