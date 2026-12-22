import {goR,getup,kbell} from './_k_ballistic.js';
const b=kbell();
// by way of the elbow, then the arm straightens onto the hand
goR({primary:'abs',secondary:['glutes','front_delts'],cam:[-27,12,22],update:r=>getup(b,2*r)});
