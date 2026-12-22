import {start,V,lerp,tower,pulley,link,box,add,steel,dark,pose,dir,fk,stand,holdBar,cbar,vHinge} from './_wL.js';
const tw=tower({z:7.6,h:17,travel:3.2}),P0=V(0,1.3,5.8);pulley(P0);add(box(.6,.4,1.9),steel,V(0,.7,6.5));const bar=cbar(3.0),c=link(.06,dark);
// overhand grip, wrists straight. mistake: the wrists flick back at the top
start({primary:'forearms',secondary:['biceps'],follow:0,cam:[33,7,7],cam2:[-27,8,20],setup:{cam:[33,7,7]},fault:{red:['wrists'],cam:[33,7,3]},rects:tw.rects,update(r,m){const x=m.bad,q=1-m.set;
 pose({...vHinge({pelvis:V(0,8.55,0),clav:{e:-1}},q),leg:stand(1.35),arm:(S,s)=>fk(S,s,{u:dir(s,4+12*q,.07),fa:dir(s,lerp(20,127,r)+12*q,.0),g:180,gx:2.15,w:-52*x})});
 holdBar(bar);bar.quaternion.identity();c.set(bar.aim(P0),P0);tw.set(r)}});
