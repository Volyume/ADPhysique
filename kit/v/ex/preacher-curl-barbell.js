import {start,V,lerp,out,barbell} from '../kit.js';
import {pose,dir,fk,holdBar,preacher,PRE,preLeg} from './_e_arms.js';
const pb=preacher(),bar=barbell({plates:[[1.45,.38]],half:8.0,grip:5.4});
start({primary:'biceps',secondary:[],cam:[17,13,27],rects:pb.rects,update(r){
 pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,clav:PRE.clav,leg:preLeg,arm:(S,s)=>fk(S,s,{u:dir(s,PRE.A,0),fa:dir(s,PRE.A+lerp(13,126,r),0),gx:2.2})});
 pb.fit(out.L);holdBar(bar)}});
