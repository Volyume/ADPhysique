// face pulls on a rope or band, group wN
import {start,pose,V,D,lerp,ss,tower,pulley,link,box,add,steel,out,rot} from './_wN.js';
import {rope} from './_wA.js';
export const legsStag=(H,s)=>({A:V(1.35*s,.71,s>0?1.1:-1.0),pole:V(.12*s,0,1)});
export function headTower({ZT=11.4,PY=15.6,PZ=10.2}={}){const tw=tower({z:ZT,h:18.5,travel:4.6});pulley(V(0,PY,PZ));add(box(1.2,1.3,.5),steel,V(0,PY,ZT-.65));for(const s of [1,-1])add(box(.12,.8,1.2),steel,V(.28*s,PY,PZ+.3));add(box(4.4,.5,3.0),steel,V(0,.26,ZT-.6));return {tw,P:V(0,PY,PZ-.3),rects:[[0,ZT-.6,5.3,3]]}}
// e(r,b) shoulder height, lift(r) extra hand height, drop: how much lower the hands end in the mistake; bad(o,r,b,s) changes the arm
export function facePull({e=r=>1,pr=[9,-12],w=2.75,lift=()=>0,drop=0,bad=null,body=()=>({}),rig,...o}){const t=rig||headTower(),rp=rig?null:rope();
 start({setup:{cam:[-33,6,-8]},rects:t.rects,...o,update(r,m){const b=m.bad,q=1-m.set,B_=body(r,b);
  pose({pelvis:V(0,8.5-.05*q,.5*q+(B_.z||0)),pitch:-3+5*q+(B_.p||0),spine:B_.sp||0,neck:2+(B_.nk||0),clav:{e:e(r,b),p:lerp(...pr,r)+(B_.cp||0)},leg:legsStag,
   arm:(S,s)=>{const x=lerp(.62,w,r**.9),a={G:V(x*s,lerp(15.0,15.75,r)+lift(r)-drop*b*r-1.7*q,lerp(5.75,1.35,r)-1.9*q),k:V(lerp(.1,.55,r)*s,lerp(1,.35,r),lerp(-.25,-.8,r)),pole:V(s,lerp(-.75,-.12,r),lerp(-.2,-.35,r))};if(b&&bad)bad(a,r,b,s,S);return a}});
  if(rp){rp.set(out,t.P);t.tw.set(r)}else t.after(r,m)}})}
