import {start,V,lerp,tower,pulley,link,box,add,steel,dark} from '../kit.js';
import {pose,dir,fk,stand,holdBar,cbar,vHinge,vSwing} from './_e_arms.js';
const tw=tower({z:7.6,h:17,travel:3.4}),P0=V(0,1.3,5.8);pulley(P0);add(box(.6,.4,1.9),steel,V(0,.7,6.5));const bar=cbar(3.0),c=link(.06,dark);
start({primary:'biceps',secondary:[],cam:[33,7,7],cam2:[-27,8,20],setup:{cam:[33,7,7]},fault:{mode:'redo',red:['lower_back','hips']},rects:tw.rects,update(r,m){const q=1-m.set,[P,sw]=vSwing(vHinge({pelvis:V(0,8.55,0),clav:{e:-1}},q),r,m,1.1);
 pose({...P,leg:stand(1.35),arm:(S,s)=>fk(S,s,{u:dir(s,4+16*sw+14*q,.07),fa:dir(s,lerp(20,137,r)+14*q,.03),gx:2.25})});
 holdBar(bar);bar.quaternion.identity();c.set(bar.aim(P0),P0);tw.set(r)}});
