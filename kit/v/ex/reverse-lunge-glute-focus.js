import {start,lungePhase,lunge,pair,hang,upFault} from './_wE.js';
import {redSide} from './_c_squat_hinge.js';
const db=pair();redSide(1);
start({primary:'glutes',secondary:['quads'],first:'lower',phase:lungePhase,cam:[31,6,-13],cam2:[27,5,20],setup:{cam:[27,5,20]},fault:{red:['calves','quads'],cam:[33,4,7],phase:upFault(.55)},update(r,m){lunge(r,{lean:22,arm:()=>hang,m,flt:'toes'});db()}});
