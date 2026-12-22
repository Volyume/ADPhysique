import {start,V,lerp,tower,pulley,link,box,add,steel,dark,out} from '../kit.js';
import {pose,dir,fk,stand,rope} from './_e_arms.js';
const tw=tower({z:6.2,h:18,travel:4.2}),P=V(0,17,4.6);pulley(P);add(box(.6,.5,1.9),steel,V(0,17.6,5.3));const rp=rope(3),c=link(.06,dark);
start({primary:'triceps',secondary:[],cam:[31,6,-15],cam2:[-27,6,-23],setup:{cam:[31,6,-15]},fault:{red:['shoulders','upper_back']},rects:tw.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,8.5-.35*b,-.35-2.0*b),pitch:12+25*b-9*q,spine:8*b,neck:-3-4*b,clav:{e:-3+9*b+5*q,p:8*b},leg:stand(1.3),arm:(S,s)=>fk(S,s,{u:dir(s,-3+22*b+32*q,.1+.14*b),fa:dir(s,lerp(112,9,r)+12*b+16*q,lerp(-.42,.12,r)-.12*b),g:lerp(90,112,r)})});
 c.set(rp.set(P),P);tw.set(r)}});
