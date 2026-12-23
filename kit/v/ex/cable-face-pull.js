import {facePull} from './_wN2.js';
import {V,lerp} from './_wN.js';
// rope ends split beside the face. mistake: rope kept together and pulled into the chest
facePull({primary:'rear_delts',secondary:['back','traps'],cam:[24,11,-26],cam2:[-25,8,-24],setup:{cam:[33,6,-8]},fault:{red:['elbows','shoulders'],cam:[31,8,-14]},
 bad:(a,r,b,s)=>{const w=b*r;a.G.lerp(V(.80*s,12.9,2.35),w);a.k.lerp(V(-.1*s,1,.05),w);a.pole.lerp(V(.35*s,-1,-.7),w)}});
