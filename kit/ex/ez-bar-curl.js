import {start,V,lerp} from '../kit.js';
import {pose,dir,fk,stand,holdBar,ez,EZX,EZY,EZA} from './_e_arms.js';
const bar=ez({R:1.6});
start({primary:'biceps',secondary:[],cam:[17,6,31],update(r){
 pose({pelvis:V(0,8.55,0),clav:{e:-1},leg:stand(1.4),arm:(S,s)=>fk(S,s,{u:dir(s,4,.08),fa:dir(s,lerp(19,137,r),0),g:EZA,gx:EZX})});
 holdBar(bar,EZY)}});
