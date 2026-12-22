import {redArm} from './_vf.js';redArm(1);
import {midFault,start,pose,V,lerp,ss,kbell,press,out,relaxedOut,legs} from './_l_kb.js';
const kb=kbell({r:.85}),o={u:[.16,-.93,.42],f:[-.06,1,.0],a:10};
start({primary:'front_delts',secondary:['forearms','triceps'],first:'lift',cam:[19,4,33],cam2:[-26,5,25],setup:{cam:[19,4,33]},fault:{red:['wrists'],cam:[14,4,34],phase:midFault(.5)},update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,8.55,0),spine:12*q,neck:8*q,clav:{L:{e:lerp(0,15,r),p:lerp(3,0,r)},R:{e:-2}},arm:(S,s)=>s>0?press(S,s,r,{o,a1:60,bow:.95}):relaxedOut(S,s),leg:legs()});{const o_=out.L,bk=o_.f.clone().cross(o_.k).negate(),w=ss(0,1,q),a=(124*w+72*b)*Math.PI/180;kb.place(o_.G,o_.k,w||b?V(0,1,0).lerp(o_.f,Math.min(1,w*3)).multiplyScalar(Math.cos(a)).addScaledVector(bk,Math.sin(a)):V(0,1,0))}}});
