import {start,barbell,pullW,CONV,kp,THREE,add,dark,V} from './_wA.js';
// bar as thick as a drinks can
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5,r:.25});
const f=pullW(bar,{...CONV,gp:.36,grip:.86,flt:{slip:.42}});
start({primary:'back',secondary:['forearms','hamstrings'],cam:[28,8,-22],cam2:[-29,7,16],setup:{cam:[31,8,14]},fault:{red:['wrists','forearms'],cam:[31,7,13],phase:kp([[0,0,0],[.19,.74,0],[.29,.74,1],[.37,.74,1],[.49,0,1],[.57,0,0],[.60,0,0],[.77,1,0],[.80,1,0],[.985,0,0],[1,0,0]])},update(r,m){f(r,m)}});
