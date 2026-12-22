import {goR,getup,kbell} from './_k_ballistic.js';
const b=kbell();
goR({primary:'abs',secondary:['front_delts'],cam:[-27,12,22],update:r=>getup(b,r)});
