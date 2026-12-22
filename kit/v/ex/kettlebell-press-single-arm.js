import {keepAmber} from './_vf.js';keepAmber({13:.4});
import {start,rackQ,pose,V,lerp,kbell,press,onArm,relaxedOut,legs} from './_l_kb.js';
const kb=kbell();
start({primary:'front_delts',secondary:['triceps','abs'],first:'lift',cam:[19,4,33],cam2:[-24,5,27],setup:{cam:[19,4,33]},fault:{red:['abs','lower_back'],cam:[3,4,36]},update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(.75*b,8.55-.07*b,0),pitch:0,side:26*b,spine:18*q,neck:10*q,clav:{L:{e:lerp(0,15,r),p:lerp(3,0,r)},R:{e:-2}},arm:(S,s)=>s>0?press(S,s,r,{o:rackQ(q)}):relaxedOut(S,s),leg:legs()});onArm(kb,'L')}});
