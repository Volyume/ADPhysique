import {pose} from './_e_arms.js';
import {start,V,tower,pulley,link,box,add,rod,steel,chrome,dark,vinyl,fk,cuff,out,lerp} from './_f_glutes_core_neck.js';
const ZT=8.0,tw=tower({z:ZT,h:16,travel:3.2}),PU=V(.6,1.15,ZT-1.35);
add(box(1.6,1.0,.5),steel,V(.35,1.15,ZT-.8));for(const s of [1,-1])add(box(.12,1.0,1.0),steel,V(.6+.2*s,1.15,PU.z+.25));pulley(PU);const cb=link(.06,dark),st=cuff();
const HB=V(0,11.0,ZT-2.6);for(const s of [1,-1])rod(V(1.6*s,HB.y,HB.z),V(1.6*s,HB.y,ZT-.2),.13,chrome);rod(V(-1.75,HB.y,HB.z),V(1.75,HB.y,HB.z),.15,chrome);
// low step under the standing foot so the straight leg clears the floor
const ST=.7;add(box(1.9,ST-.12,3.6,.08),steel,V(-1.15,(ST-.12)/2,.45));add(box(1.9,.12,3.6,.05),dark,V(-1.15,ST-.06,.45));
start({primary:'glutes',secondary:['hamstrings'],cam:[27,6,-24],cam2:[33,6,8],setup:{cam:[27,6,-24]},fault:{red:['lower_back'],cam:[33,6,-10]},rects:[...tw.rects,[-1.15,.45,1.9,3.6]],update(r,m){const b=m.bad,q=1-m.set,H=V(-.12,8.98,-.2),p=24+9*b-14*q;
 pose({pelvis:H,pitch:p,spine:-30*b,neck:-7,head:-7,arm:(S,s)=>({G:V(1.05*s,HB.y,HB.z),k:V(-s,0,0),pole:V(s,-.8,-.2)}),
  leg:(h,s)=>s<0?{A:V(-1.1,.71+ST,-.1),pole:V(-.1,0,1)}:fk(h,1,lerp(24,-31,r)-16*b-17*q,lerp(9,10,r)+10*b+8*q,2,lerp(-10,8,r)-10*Math.sin(Math.PI*r))});
 const e=st.set(out.legL.K,out.legL.A,PU),a=PU.clone().add(V(0,-.42,0));cb.set(e,a);tw.set(r)}});
