import {start,pose,V,lerp,kbell,press,onArm,relaxedOut,legs} from './_l_kb.js';
const kb=kbell();
start({primary:'front_delts',secondary:['triceps','abs'],first:'lift',cam:[19,4,33],update(r){
 pose({pelvis:V(0,8.55,0),pitch:0,neck:0,clav:{L:{e:lerp(0,15,r),p:lerp(3,0,r)},R:{e:-2}},arm:(S,s)=>s>0?press(S,s,r):relaxedOut(S,s),leg:legs()});onArm(kb,'L')}});
