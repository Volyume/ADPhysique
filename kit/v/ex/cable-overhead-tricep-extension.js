import {start,V,lerp,tower,pulley,link,box,add,steel,dark} from '../kit.js';
import {pose,dir,fk,rope,vWing,vAtStart} from './_e_arms.js';
const tw=tower({z:-9.2,h:17,travel:4.6}),P=V(0,2.2,-7.7);pulley(P);add(box(.6,.5,1.7),steel,V(0,1.55,-8.4));const rp=rope(3),c=link(.06,dark);
start({primary:'triceps',secondary:[],cam:[29,6,20],cam2:[-22,6,27],setup:{cam:[29,6,20]},fault:{phase:vAtStart(.8),red:['elbows','shoulders'],cam:[8,6,33]},rects:tw.rects,update(r0,m){const b=m.bad,q=1-m.set,r=r0+q*.96;
 pose({pelvis:V(0,8.3,.1-.1*q),pitch:9-6*q,neck:7-6*q,head:2,clav:{e:16,p:4},leg:(H,s)=>({A:V(1.15*s,.71,s>0?1.5:-1.3),pole:V(.1*s,0,1)}),
  arm:(S,s)=>vWing(fk(S,s,{u:dir(s,164,-.03),fa:dir(s,lerp(292,174,r),lerp(-.3,.005,r)),g:lerp(90,105,r)}),s,b)});
 c.set(rp.set(P),P);tw.set(r)}});
