import {start,V,lerp,pose,dir,fk,stand,vWing,skullBar,holdBar,VA} from './_wL.js';
const bar=skullBar();
start({primary:'triceps',secondary:[],first:'lower',follow:0,cam:[29,6,18],cam2:[-22,6,27],setup:{cam:[-22,6,27]},fault:{red:['elbows','shoulders'],cam:[8,6,33]},update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.55,.0),pitch:1,neck:4,clav:{e:lerp(17,3,j),p:6},leg:stand(1.5),arm:(S,s)=>VA.curlUp(vWing(fk(S,s,{u:dir(s,170,-.05),fa:dir(s,lerp(182,289,r),lerp(-.14,-.17,r)),g:180,gx:1.45}),s,x),s,j,V(1.6,10.6,1.75),1.0,{pole:V(.35,-1,.35),dx:.1})});holdBar(bar)}});
