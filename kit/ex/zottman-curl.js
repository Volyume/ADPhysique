import {start,V,lerp,ss,dumbbell} from '../kit.js';
import {pose,dir,fk,stand} from './_e_arms.js';
import {dbs} from './_j_arms_core.js';
const db=[dumbbell(),dumbbell()];
// q 0..1 up palms up, 1..2 turn at the top, 2..3 down palms down, 3..4 turn back at the bottom
start({primary:'biceps',secondary:['forearms'],cam:[18,5,31],samples:[0,.5,1,1.5,2,2.5,3,3.5],views:[.5,1.5,2.5],
 phase:t=>{t-=.1;if(t<=0||t>=4.5)return 0;if(t<1.2)return ss(0,1.2,t);if(t<1.75)return 1+ss(1.25,1.75,t);if(t<3.95)return 2+ss(1.8,3.95,t);return t<4.45?3+ss(3.95,4.45,t):0},
 update(q){const r=q<=1?q:q<2?1:q<3?3-q:0,p=q<=1?0:q<2?q-1:q<3?1:4-q;
 pose({pelvis:V(0,8.55,0),clav:{e:-1},leg:stand(1.25),arm:(S,s)=>fk(S,s,{u:dir(s,1,.14),fa:dir(s,lerp(12,lerp(134,126,p),r),lerp(.27,.12,r)),g:lerp(lerp(12,4,r),lerp(150,168,r),p)})});
 dbs(db)}});
