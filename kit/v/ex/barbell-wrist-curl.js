import {start,barbell} from '../kit.js';
import {sit,fore,holdBar,wbench,vSit} from './_e_arms.js';
const bn=wbench(),bar=barbell({plates:[[1.2,.36]],half:5.9,grip:4.3});
start({primary:'forearms',secondary:[],cam:[17,12,23],cam2:[-29,11,12],setup:{cam:[17,12,23]},fault:{red:['elbows','biceps'],cam:[31,9,11]},rects:bn.rects,update(r,m){const e=m.bad,q=1-m.set;sit({...vSit(q,1.7*e),arm:(S,s)=>fore(S,s,r,{dy:1.4*q+.5*e,tilt:22*e,hi:48-34*e})});holdBar(bar)}});
