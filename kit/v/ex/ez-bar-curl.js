import {start,V,lerp} from '../kit.js';
import {pose,dir,fk,stand,holdBar,ez,EZX,EZY,EZA,vHinge} from './_e_arms.js';
const bar=ez({R:1.6});
start({primary:'biceps',secondary:[],cam:[17,6,31],cam2:[-26,7,21],setup:{cam:[17,6,31]},fault:{red:['shoulders','front_delts'],cam:[31,6,14]},update(r,m){const b=m.bad,q=1-m.set;
 pose({...vHinge({pelvis:V(0,8.55,0),clav:{e:-1+4*b}},q),leg:stand(1.4),arm:(S,s)=>fk(S,s,{u:dir(s,4+52*b,.08),fa:dir(s,lerp(19,137,r)+22*b,0),g:EZA,gx:EZX})});
 holdBar(bar,EZY)}});
