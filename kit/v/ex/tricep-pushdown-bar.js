import {start,V,lerp,tower,pulley,link,box,add,steel,dark} from '../kit.js';
import {pose,dir,fk,stand,holdBar,cbar} from './_e_arms.js';
const tw=tower({z:6.4,h:18,travel:4.2}),P=V(0,17,4.4);pulley(P);add(box(.6,.5,2.1),steel,V(0,17.6,5.3));const bar=cbar(2.9),c=link(.06,dark);
start({primary:'triceps',secondary:[],cam:[31,6,-15],cam2:[-27,6,-23],setup:{cam:[31,6,-15]},fault:{red:['elbows','shoulders']},rects:tw.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,8.5,-.35),pitch:9-6*q,neck:-2,clav:{e:-3+5*q},leg:stand(1.3),arm:(S,s)=>fk(S,s,{u:dir(s,1+48*b+30*q,.07),fa:dir(s,lerp(112,12,r)+36*b+16*q,-.05),g:180,gx:2.05})});
 holdBar(bar);bar.quaternion.identity();c.set(bar.aim(P),P);tw.set(r)}});
