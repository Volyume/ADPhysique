import {start,V,lerp,tower,pulley,link,box,add,steel,dark} from '../kit.js';
import {pose,dir,fk,stand,holdBar,cbar} from './_e_arms.js';
const tw=tower({z:6.4,h:18,travel:4.2}),P=V(0,17,4.3);pulley(P);add(box(.6,.5,2.2),steel,V(0,17.6,5.25));const bar=cbar(2.7),c=link(.06,dark);
start({primary:'triceps',secondary:[],cam:[33,6,-9],rects:tw.rects,update(r){
 pose({pelvis:V(0,8.5,-.4),pitch:8,neck:-2,clav:{e:-3},leg:stand(1.3),arm:(S,s)=>fk(S,s,{u:dir(s,2,.05),fa:dir(s,lerp(116,11,r),-.06),g:180,gx:1.95})});
 holdBar(bar);bar.quaternion.identity();c.set(bar.aim(P),P);tw.set(r)}});
