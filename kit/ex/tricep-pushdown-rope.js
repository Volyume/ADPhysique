import {start,V,lerp,tower,pulley,link,box,add,steel,dark,out} from '../kit.js';
import {pose,dir,fk,stand,rope} from './_e_arms.js';
const tw=tower({z:6.2,h:18,travel:4.2}),P=V(0,17,4.6);pulley(P);add(box(.6,.5,1.9),steel,V(0,17.6,5.3));const rp=rope(3),c=link(.06,dark);
start({primary:'triceps',secondary:[],cam:[31,6,-15],rects:tw.rects,update(r){
 pose({pelvis:V(0,8.5,-.35),pitch:12,neck:-3,clav:{e:-3},leg:stand(1.3),arm:(S,s)=>fk(S,s,{u:dir(s,-3,.1),fa:dir(s,lerp(112,9,r),lerp(-.42,.12,r)),g:lerp(90,112,r)})});
 c.set(rp.set(P),P);tw.set(r)}});
