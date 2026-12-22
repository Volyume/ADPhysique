import {thrustPose,crossBench} from './_f_glutes_core_neck.js';
import {start,pose,V,X,rot,lerp,ss,win,legMix,fk,link,bandM,crease,tk,add,THREE,flatHand,rod,chrome,steel} from './_wE.js';
// band runs from the feet of the bench, low behind the lifter, over the front of the hips
const rects=crossBench(),N=11,seg=Array.from({length:N-1},()=>link(.14,bandM)),dot=Array.from({length:N},()=>add(new THREE.SphereGeometry(.14,14,10),bandM)),AN=V(3.5,.62,.25);
for(const s of [1,-1])add(new THREE.TorusGeometry(.34,.09,12,28),bandM,V(3.5*s,.44,.12));
start({primary:'glutes',secondary:['hamstrings'],cam:[31,9,12],cam2:[27,10,-19],setup:{cam:[31,9,12]},fault:{red:['hips','lower_back'],cam:[-33,7,4]},rects,update(r,m){const b=m.bad,q=1-m.set;
 const T=thrustPose(r),G=crease(T.H,T.p,T.A(1),T.pole(1),1.02);T.H.y-=.3*b;const n=tk(0,1,T.p),roll=rot(V(0,0,1),17*b);
 const f=(x,d)=>{const v=G.clone().addScaledVector(n,-d).sub(T.H).setX(x).applyQuaternion(roll).add(T.H);return v};
 pose({pelvis:T.H,pitch:T.p+10*q,roll:17*b,twist:-6*b,spine:10*q,neck:lerp(4,20,r)+4*q,head:lerp(2,14,r)+2*q,arm:(S,s)=>({G:f(1.35*s,-.04),k:V(-s,0,0),pole:V(s,-.1,-.2)}),
  leg:(h,s)=>{const P={A:T.A(s).setX(1.2*s),pole:T.pole(s)};return s>0?P:legMix(win(q,.35,1),s,P,fk(h,-1,lerp(152,118,r)-12*b,lerp(62,36,r),4,6),.4)}});
 const p=[V(-AN.x,AN.y,AN.z),f(-2.15,1.35),f(-1.98,.80),f(-1.6,.22),f(-.9,.0),f(0,.02),f(.9,.0),f(1.6,.22),f(1.98,.80),f(2.15,1.35),AN];p.forEach((v,i)=>{dot[i].position.copy(v);if(i<N-1)seg[i].set(v,p[i+1])})}});
