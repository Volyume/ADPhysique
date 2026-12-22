import {start,V,lerp,tower,pulley,link,box,add,steel,dark} from '../kit.js';
import {pose,dir,fk,stand,holdBar,cbar} from './_e_arms.js';
import * as VA from './_va.js';
const tw=tower({z:6.4,h:18,travel:4.2}),P=V(0,17,4.3);pulley(P);add(box(.6,.5,2.2),steel,V(0,17.6,5.25));const bar=cbar(2.7),c=link(.06,dark);
start({primary:'triceps',secondary:[],cam:[33,6,-9],cam2:[-33,8,-11],setup:{cam:[33,7,8]},fault:{red:['elbows','shoulders'],cam:[36,5,-3]},follow:0,rects:tw.rects,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.5,-.4),pitch:8-5*j+9*x,spine:7*j,neck:-2,clav:{e:-3},leg:stand(1.3),arm:(S,s)=>fk(S,s,{u:dir(s,2+30*j+42*x,.05),fa:dir(s,lerp(116,11,r)+8*j-16*x,-.06),g:180,gx:1.95})});
 holdBar(bar);bar.quaternion.identity();c.set(bar.aim(P),P);tw.set(r)}});
