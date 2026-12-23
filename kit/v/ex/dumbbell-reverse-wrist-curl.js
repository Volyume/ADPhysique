import {start,dumbbell,along,out,lerp,ss,sit2,foreG,DOWN,wbench,freeThigh,vSit,redSide} from './_wL.js';
redSide(1);const bn=wbench(),db=dumbbell({r:.52,w:.55});
// mistake: a heavy bell is jerked up with the whole forearm
start({primary:'forearms',secondary:[],follow:0,cam:[30,13,8],cam2:[15,12,26],setup:{cam:[15,12,26]},fault:{mode:'redo',red:['elbows','biceps'],cam:[32,9,7]},rects:bn.rects,update(r,m){const e=m.bad*(m.f?ss(.1,.8,r):1),q=1-m.set;sit2({...vSit(q,1.5*e),thumb:{R:0},arm:(S,s)=>s>0?foreG(S,s,{w:lerp(DOWN[0],lerp(DOWN[1],4,e),r),dy:1.3*q+.9*e,tilt:27*e}):freeThigh(S,s)});along(db,out.L.G,out.L.k)}});
