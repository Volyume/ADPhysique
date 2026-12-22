import {start,pose,V,tower,pulley,link,box,add,rod,steel,chrome,dark,fk,cuff,out,lerp,win,legMix} from './_wE.js';
const ZT=7.6,tw=tower({z:ZT,h:15.5,travel:3.4}),PU=V(.5,1.15,ZT-1.35);
add(box(1.4,1.0,.5),steel,V(.3,1.15,ZT-.8));for(const s of [1,-1])add(box(.12,1.0,1.0),steel,V(PU.x+.2*s,1.15,PU.z+.25));pulley(PU);const cb=link(.06,dark),st=cuff();
const HB=V(0,9.3,ZT-1.75);for(const s of [1,-1])rod(V(1.6*s,HB.y,HB.z),V(1.6*s,HB.y,ZT-.2),.13,chrome);rod(V(-1.75,HB.y,HB.z),V(1.75,HB.y,HB.z),.15,chrome);
// bent knee: the sole of the foot is driven back and up
start({primary:'glutes',secondary:[],cam:[27,7,-22],cam2:[33,5,9],setup:{cam:[33,6,3]},fault:{red:['lower_back'],cam:[33,6,-9]},rects:tw.rects,update(r,m){const b=m.bad,q=1-m.set,H=V(-.12,8.36,-.75+.55*q+.45*b),p=42-23*q+12*b;
 pose({pelvis:H,pitch:p,spine:12*q-44*b,neck:-12+10*q-4*b,head:-10+12*q-6*b,arm:(S,s)=>({G:V(1.05*s,HB.y,HB.z),k:V(-s,0,0),pole:V(s,-.8,-.2)}),
  leg:(h,s)=>s<0?{A:V(-1.05,.71,-.35),pole:V(-.1,0,1)}:legMix(win(q,.45,1),s,{A:V(.95,.71,-.35),pole:V(.1,0,1)},fk(h,1,lerp(38,-46,r)-9*b,lerp(66,50,r)+14*Math.sin(Math.PI*r)+4*b,2,lerp(-4,6,r)),.15)});
 cb.set(st.set(out.legL.K,out.legL.A,PU),PU.clone().add(V(0,-.42,0)));tw.set(r)}});
