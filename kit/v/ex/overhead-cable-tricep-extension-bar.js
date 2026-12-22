import {start,V,lerp,link,dark,pose,dir,fk,cbar,holdBar,vWing,OH,splitLeg,lowTower,VA} from './_wL.js';
const t=lowTower(),bar=cbar(2.3),c=link(.06,dark);
start({...OH,first:'lower',cam:[30,6,16],cam2:[-22,6,27],setup:{cam:[-22,6,27]},fault:{red:['elbows','shoulders'],cam:[8,6,33]},rects:t.rects,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.3,.1),pitch:9-3*j,neck:6,head:2,clav:{e:16,p:4},leg:splitLeg,arm:(S,s)=>vWing(fk(S,s,{u:dir(s,163+4*j,-.05),fa:dir(s,lerp(175,289,Math.max(r,.55*j)),lerp(-.10,-.16,r)),g:180,gx:1.5}),s,x)});
 holdBar(bar);bar.quaternion.identity();c.set(bar.aim(t.P),t.P);t.tw.set(1-r)}});
