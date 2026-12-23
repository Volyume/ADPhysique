import {liveFeet,start,pose,V,lerp,fk,post,relaxed,slouch,link,rod,box,add,steel,dark} from './_wI.js';
import {tower,pulley,cuff,out,win,legMix} from './_f_glutes_core_neck.js';
// back to the tower, cable from the low pulley to a cuff on the left ankle; the right hand steadies on a post
const ZT=-8.2,tw=tower({z:ZT,h:15.5,travel:3.2}),PU=V(.5,1.15,ZT+1.35);add(box(1.9,1.3,.5),steel,V(.2,1.15,ZT+.8));for(const s of [1,-1])add(box(.12,1.0,1.0),steel,V(.5+.2*s,1.15,PU.z-.25));pulley(PU);const cb=link(.06,dark),st=cuff(),ps=post(-3.0,.6,12.4),g=ps.grip(9.6);
start({primary:'quads',secondary:[],first:'lift',cam:[29,5,15],cam2:[34,6,-9],setup:{cam:[31,5,11]},fault:{red:['lower_back'],cam:[34,5,3]},rects:[...tw.rects,...ps.rects],update(r,m){const b=m.bad,q=1-m.set,sl=slouch(q),H=V(-.12,8.44,.75*b);
 pose({pelvis:H,pitch:1-19*b+sl.pitch,spine:sl.spine-15*b,neck:1+sl.neck+14*b,head:sl.head+8*b,clav:{e:-1,p:sl.p},arm:(S,s)=>s<0?g(S,s):relaxed(S,s,14),
  leg:(h,s)=>s<0?{A:V(-1.05,.71,0),pole:V(-.1,0,1)}:legMix(win(q,.35,1),s,{A:V(1.0,.71,.1),pole:V(.1,0,1)},fk(h,1,lerp(-9,98,r)+8*b,lerp(12,96,r),3,lerp(-14,4,r)),.1)});
 cb.set(st.set(out.legL.K,out.legL.A,PU),PU.clone().add(V(0,.42,0)));tw.set(r);liveFeet([...tw.rects,...ps.rects])}});
