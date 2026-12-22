import {start,lungePhase,lunge,pair,hang,upFault} from './_wE.js';
import {redSide} from './_c_squat_hinge.js';
const db=pair();redSide(1);
start({primary:'glutes',secondary:['quads'],first:'lower',phase:lungePhase,cam:[23,8,-24],cam2:[21,6,27],setup:{cam:[21,6,27]},fault:{red:['calves','quads'],cam:[32,5,9],phase:upFault(.55)},update(r,m){lunge(r,{cross:1,bot:[4.55,-1.4],lean:23,arm:()=>hang,m,flt:'toes'});db()}});
