import {start,V,lerp,tower,pulley,link,box,add,steel,dark} from '../kit.js';
import {pose,dir,fk,rope} from './_e_arms.js';
const tw=tower({z:-9.2,h:17,travel:4.6}),P=V(0,2.2,-7.7);pulley(P);add(box(.6,.5,1.7),steel,V(0,1.55,-8.4));const rp=rope(3),c=link(.06,dark);
start({primary:'triceps',secondary:[],cam:[29,6,20],rects:tw.rects,update(r){
 pose({pelvis:V(0,8.3,.1),pitch:9,neck:7,head:2,clav:{e:16,p:4},leg:(H,s)=>({A:V(1.15*s,.71,s>0?1.5:-1.3),pole:V(.1*s,0,1)}),
  arm:(S,s)=>fk(S,s,{u:dir(s,164,-.03),fa:dir(s,lerp(292,174,r),lerp(-.3,.005,r)),g:lerp(90,105,r)})});
 c.set(rp.set(P),P);tw.set(r)}});
