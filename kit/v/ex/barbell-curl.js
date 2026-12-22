import {start,V,lerp,barbell} from '../kit.js';
import {pose,dir,fk,stand,holdBar,vHinge,vSwing} from './_e_arms.js';
const bar=barbell({plates:[[1.75,.4]],half:8.6,grip:5.6});
start({primary:'biceps',secondary:[],cam:[17,6,31],cam2:[-26,7,21],setup:{cam:[17,6,31]},fault:{mode:'redo',red:['lower_back','hips'],cam:[31,6,13]},update(r,m){const q=1-m.set,[P,sw]=vSwing(vHinge({pelvis:V(0,8.55,0),clav:{e:-1}},q),r,m,1.1);
 pose({...P,leg:stand(1.4),arm:(S,s)=>fk(S,s,{u:dir(s,5+18*sw,.08),fa:dir(s,lerp(19,137,r),.05),gx:2.5})});
 holdBar(bar)}});
