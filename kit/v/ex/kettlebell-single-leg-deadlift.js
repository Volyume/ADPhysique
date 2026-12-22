import {start,pose,V,D,lerp,rot,kbell,hang,out,DIM,side,drop,footShadows} from './_l_kb.js';
const kb=kbell({r:.92}),PX=-.72;
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,6,-19],cam2:[-31,6,-14],setup:{cam:[-22,5,28]},fault:{red:['hips','lower_back'],cam:[12,9,-33]},update(r,m){const bf=m.bad,q=1-m.set;
 const a=lerp(3,31,r)*D,b=lerp(2,4,r)*D,K=V(0,.71+DIM.LS*Math.cos(b),DIM.LS*Math.sin(b)),H=V(PX,K.y+DIM.LT*Math.cos(a)-.02,K.z-DIM.LT*Math.sin(a)),pt=lerp(1,80,r),qa=lerp(9,80,r),flex=lerp(7.72,7.8,r);
 pose({pelvis:H.add(V(0,.1*bf,0)),roll:-38*bf,spine:12*q,pitch:pt,neck:-pt*.12,head:-pt*.10,clav:{e:-3},
  arm:(S,s)=>{if(s>0)return {...side(S,s,lerp(10,38,r),{zf:.04,soft:.2}),curl:.28};const z=lerp(.55,1.95,r),x=S.x+lerp(-.98,.35,r);return {G:V(x,drop(S,x,z),z),k:V(lerp(.15,.8,r),0,lerp(1,.6,r)),pole:V(-.3,0,-1)}},
  leg:(h,s)=>s>0?{A:V(.27,.71,0),pole:V(.08,0,1),foot:rot(V(0,1,0),4)}:{A:h.clone().add(V(-.05,-Math.cos(qa*D),-Math.sin(qa*D)).multiplyScalar(flex)).lerp(V(-1.72,.71,0),q),pole:V(-.05,-Math.sin(qa*D),Math.cos(qa*D)),foot:rot(V(1,0,0),lerp(24,98,r)*(1-q))}});
 hang(kb,'R');footShadows()}});
