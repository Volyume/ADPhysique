import {start,oneLeg,side,lerp} from './_wK.js';
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,7,-18],cam2:[30,7,16],setup:{cam:[31,6,14]},fault:{red:['lower_back','upper_back'],cam:[33,6,-8]},update(r,m){oneLeg(r,m,{thumb:{L:0,R:0},arm:(S,s)=>({...side(S,s,lerp(12,74,r),{zf:.05,soft:.14}),curl:.25})})}});
