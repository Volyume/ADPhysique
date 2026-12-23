import {start,barbell,holdBar,lerp,sit,foreG,DOWN,wbench,vSit} from './_wL.js';
const bn=wbench(),bar=barbell({plates:[[1.2,.36]],half:5.9,grip:4.3});
start({primary:'forearms',secondary:[],follow:0,cam:[17,13,23],cam2:[-14,12,28],setup:{cam:[17,13,23]},fault:{red:['elbows','biceps'],cam:[13,9,31]},rects:bn.rects,update(r,m){const e=m.bad,q=1-m.set;sit({...vSit(q,1.7*e),arm:(S,s)=>foreG(S,s,{w:lerp(DOWN[0],lerp(DOWN[1],-8,e),r),dy:1.3*q+.5*e,tilt:23*e})});holdBar(bar)}});
