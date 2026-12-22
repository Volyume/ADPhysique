import {start,pose,V,D,lerp,ss,rot,dumbbell,along,out,DIM,side,drop,footShadows} from './_c_squat_hinge.js';
const db=dumbbell(),PX=-.72;
const legR=(h,s,k,q,o)=>q>0?{A:o.A.lerp(V(-1.75,.71,-.1),1-k).add(V(0,.25*Math.sin(Math.PI*k),0)),pole:o.pole.lerp(V(-.1,0,1),1-k),foot:o.foot.slerp(rot(V(0,1,0),-5),1-k)}:o;
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,6,-19],cam2:[-30,6,-19],setup:{cam:[33,6,-8]},fault:{red:['lower_back','upper_back']},update(r,m){const w=m.bad,q1=1-m.set,k=ss(.15,.95,m.set);
 const a=lerp(3,31,r)*D,b=lerp(2,4,r)*D,K=V(0,.71+DIM.LS*Math.cos(b),DIM.LS*Math.sin(b)),H=V(PX,K.y+DIM.LT*Math.cos(a)-.02,K.z-DIM.LT*Math.sin(a)),pt=lerp(1,80,r),q=lerp(9,80,r)-24*w,flex=lerp(7.72,7.8,r);
 pose({pelvis:H,pitch:pt*(1-.38*w)-3*q1,spine:52*w+18*q1,neck:-pt*.12+10*w+10*q1,head:-pt*.10+6*w+5*q1,clav:{e:-3},
  arm:(S,s)=>{if(s>0)return {...side(S,s,lerp(10,38,r),{zf:.04,soft:.2}),curl:.28};const z=lerp(.95,1.95,r),x=S.x+lerp(-.35,.5,r);return {G:V(x,drop(S,x,z),z),k:V(lerp(.55,.95,r),0,lerp(.84,.3,r)),pole:V(-.3,0,-1)}},
  leg:(h,s)=>s>0?{A:V(.27,.71,0),pole:V(.08,0,1),foot:rot(V(0,1,0),4)}:legR(h,s,k,q1,{A:h.clone().add(V(-.05,-Math.cos(q*D),-Math.sin(q*D)).multiplyScalar(flex)),pole:V(-.05,-Math.sin(q*D),Math.cos(q*D)),foot:rot(V(1,0,0),lerp(24,98,r)-20*w)})});
 along(db,out.R.G,out.R.k);footShadows()}});
