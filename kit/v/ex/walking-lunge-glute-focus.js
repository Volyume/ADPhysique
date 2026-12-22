import {start,lungePhase,lunge,pair,hang} from './_wE.js';
import {redSide} from './_c_squat_hinge.js';
const db=pair();redSide(1);
start({primary:'glutes',secondary:['quads','hamstrings'],first:'lower',phase:lungePhase,cam:[31,6,-13],cam2:[27,5,20],setup:{cam:[27,5,20]},fault:{red:['quads'],cam:[33,4,7]},update(r,m){lunge(r,{mode:'fwd',zf:3.1,zr:-6.6,bot:[4.4,-.35],lean:20,arm:()=>hang,m,flt:'upright'});db()}});
