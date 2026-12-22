import {redArm} from './_vf.js';redArm(1);
import {goR,getup,kbell} from './_k_ballistic.js';
const b=kbell();
goR({primary:'abs',secondary:['front_delts'],cam:[-27,12,22],cam2:[25,12,24],setup:{cam:[-27,12,22]},fault:{red:['neck','shoulders'],cam:[-20,12,28]},update:(r,m)=>getup(b,r,{q:1-m.set,bad:m.bad})});
