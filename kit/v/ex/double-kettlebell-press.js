import {start,pose,V,lerp,rackQ,kbell,press,onArm,legs} from './_l_kb.js';
const kb=[kbell(),kbell()];
start({primary:'front_delts',secondary:['triceps'],first:'lift',cam:[17,4,34],cam2:[-24,5,27],setup:{cam:[-24,5,27]},fault:{red:['shoulders','elbows'],cam:[4,3,36]},update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(.35*b,8.55-.03*b,0),pitch:-1,side:-9*b,spine:18*q,neck:1+10*q,clav:{e:lerp(0,15,r),p:lerp(3,0,r)},arm:(S,s)=>press(S,s,s>0?r:r*(1-.62*b),{o:rackQ(q)}),leg:legs()});onArm(kb[0],'L');onArm(kb[1],'R')}});
