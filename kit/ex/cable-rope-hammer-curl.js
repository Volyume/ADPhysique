import {start,V,lerp,tower,pulley,link,box,add,steel,dark} from '../kit.js';
import {pose,dir,fk,stand} from './_e_arms.js';
import {ropeUp} from './_j_arms_core.js';
const tw=tower({z:8.0,h:17,travel:3.4}),P=V(0,1.3,6.2);pulley(P);add(box(.6,.4,1.9),steel,V(0,.7,6.9));const rp=ropeUp(2.5),c=link(.06,dark);
start({primary:'biceps',secondary:['forearms'],cam:[33,7,9],rects:tw.rects,update(r){
 pose({pelvis:V(0,8.55,0),clav:{e:-1},leg:stand(1.35),arm:(S,s)=>fk(S,s,{u:dir(s,4,.08),fa:dir(s,lerp(24,134,r),lerp(-.36,-.22,r)),g:90})});
 c.set(rp.set(P),P);tw.set(r)}});
