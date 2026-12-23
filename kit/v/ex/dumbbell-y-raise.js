import {V,lerp,out,pose,dir,fk,stand,vSlouch,dumbbell,dbs} from './_wM.js';
import {start} from './_wMlat.js';
const db=[0,1].map(()=>dumbbell({r:.5,w:.6,h:1.3}));
start({secondary:['rear_delts','traps'],cam:[14,5,34],cam2:[-29,7,-17],setup:{cam:[14,5,34]},fault:{red:['traps'],cam:[5,6,36]},update(r,m){const b=m.bad,q=1-m.set;
 pose({...vSlouch({pelvis:V(0,8.55,0),pitch:1,neck:6*b,head:4*b,clav:{e:lerp(-1,15,r)+16*b,p:2}},q),leg:stand(1.35),arm:(S,s)=>fk(S,s,{u:dir(s,lerp(4,156,r)-26*b,lerp(.12,.46,r)),fa:dir(s,lerp(16,164,r)-34*b,lerp(.12,.43,r)-.12*b),g:lerp(92,88,r)})});dbs(db)}});
