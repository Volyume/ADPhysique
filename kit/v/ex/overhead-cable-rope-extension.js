import {start,V,lerp,link,dark,pose,dir,fk,rope,vWing,OH,splitLeg,lowTower} from './_wL.js';
const t=lowTower(),rp=rope(3),c=link(.06,dark);
// more forward lean than the bar version: the arms finish forward and up in one line with the back
start({...OH,cam:[31,7,13],cam2:[-24,6,26],setup:{cam:[31,7,13]},rects:t.rects,update(r0,m){const b=m.bad,q=1-m.set,r=r0+q*.96;
 pose({pelvis:V(0,8.2,.0-.1*q),pitch:23-14*q,neck:-3+3*q,head:2,clav:{e:16,p:4},leg:splitLeg,arm:(S,s)=>vWing(fk(S,s,{u:dir(s,152+8*q,-.03),fa:dir(s,lerp(282,158,r)+8*q,lerp(-.3,.005,r)),g:lerp(90,108,r)}),s,b)});
 c.set(rp.set(t.P),t.P);t.tw.set(r)}});
