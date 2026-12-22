import {start,pose,V,lerp,kbell,press,onArm,legs} from './_l_kb.js';
const kb=[kbell(),kbell()];
start({primary:'front_delts',secondary:['triceps'],first:'lift',cam:[17,4,34],update(r){
 pose({pelvis:V(0,8.55,0),pitch:-1,neck:1,clav:{e:lerp(0,15,r),p:lerp(3,0,r)},arm:(S,s)=>press(S,s,r),leg:legs()});onArm(kb[0],'L');onArm(kb[1],'R')}});
