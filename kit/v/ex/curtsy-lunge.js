import {start,lungePhase,lunge,pair,hang} from './_wE.js';
import {redSide} from './_c_squat_hinge.js';
const db=pair();redSide(1);
start({primary:'quads',secondary:['glutes'],first:'lower',phase:lungePhase,cam:[17,6,31],cam2:[-28,7,16],setup:{cam:[17,6,31]},fault:{red:['knees'],cam:[5,6,34]},update(r,m){lunge(r,{cross:1,lean:7,arm:()=>hang,m,flt:'cave'});db()}});
