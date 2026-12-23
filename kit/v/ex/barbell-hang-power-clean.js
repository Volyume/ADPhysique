import {oly,sortK,faultSeq,HANGP,TALL,cleanFly,rackDown,QSQ,DEEP,STD,RACKP,N0} from './_wN4.js';
import {barbell} from './_wN.js';
// from mid thigh. two reps per loop. mistake: caught far too low, in a full squat
const bar=barbell({plates:[[2.25,.42],[1.75,.3]],half:10,grip:6.5}),H0={...TALL,bz:1.24};
const rep=(t,C=QSQ)=>[[t,HANGP],[t+.12,HANGP],[t+.34,{sh:14,th:33,pt:30,bz:1.14,by:0}],...cleanFly(t+.36,C),[t+1.5,{...STD,...RACKP}],...rackDown(t+1.52),[t+2.28,HANGP]];
oly({bar,floor:false,secondary:['quads','glutes','back'],cam:[29,8,-20],cam2:[-25,7,24],setup:{cam:[30,7,15]},vt:[0,.55,.85],times:[0,.35,.54,.66,.85,1.3,1.9],
 fault:{red:['knees','hips'],cam:[31,6,-14],phase:faultSeq([[0,.84,1.1,0,1],[.84,.94,1.6,1,1],[.94,1.36,.9,1,0],[2.4,4.7,2.6]])},
 K:sortK(rep(.02),rep(2.4),[[4.7,HANGP]]),KB:sortK(rep(.02,DEEP),[[4.7,HANGP]]),S:H0});
