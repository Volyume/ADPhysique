import {start,V,lerp,out} from '../kit.js';
import {pose,dir,fk,ez,holdBar,EZX,EZY,EZA,preacher,PRE,preLeg} from './_e_arms.js';
const pb=preacher(),bar=ez();
start({primary:'biceps',secondary:[],cam:[17,13,27],rects:pb.rects,update(r){
 pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,clav:PRE.clav,leg:preLeg,arm:(S,s)=>fk(S,s,{u:dir(s,PRE.A,-.02),fa:dir(s,PRE.A+lerp(13,126,r),-.02),g:EZA,gx:EZX})});
 pb.fit(out.L);holdBar(bar,EZY)}});
