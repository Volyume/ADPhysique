import {start,V,lerp,barbell} from '../kit.js';
import {pose,dir,fk,stand,holdBar} from './_e_arms.js';
const bar=barbell({plates:[[1.75,.4]],half:8.6,grip:5.6});
start({primary:'biceps',secondary:[],cam:[17,6,31],update(r){
 pose({pelvis:V(0,8.55,0),clav:{e:-1},leg:stand(1.4),arm:(S,s)=>fk(S,s,{u:dir(s,5,.08),fa:dir(s,lerp(19,137,r),.05),gx:2.5})});
 holdBar(bar)}});
