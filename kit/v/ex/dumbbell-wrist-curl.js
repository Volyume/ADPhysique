import {start,dumbbell,along,out} from '../kit.js';
import {sit,fore,wbench,vSit} from './_e_arms.js';
const bn=wbench(),db=[dumbbell({r:.55,w:.62}),dumbbell({r:.55,w:.62})];
start({primary:'forearms',secondary:[],cam:[27,12,13],cam2:[-6,12,30],setup:{cam:[27,12,13]},fault:{red:['elbows','biceps'],cam:[31,9,11]},rects:bn.rects,update(r,m){const e=m.bad,q=1-m.set;sit({...vSit(q,1.7*e),arm:(S,s)=>fore(S,s,r,{dy:1.4*q+.8*e,tilt:20*e,hi:48-34*e})});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
