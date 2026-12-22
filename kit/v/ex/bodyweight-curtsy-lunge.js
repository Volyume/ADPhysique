import {start,lungePhase,lunge,onHips,lerp} from './_wE.js';
import {redSide} from './_c_squat_hinge.js';
redSide(1);
start({primary:'glutes',secondary:['adductors','quads'],first:'lower',phase:lungePhase,cam:[20,8,-26],cam2:[13,6,32],setup:{cam:[13,6,32]},fault:{red:['knees'],cam:[5,6,34]},update(r,m){lunge(r,{cross:1,lean:12,arm:onHips(lerp(2,12,r)),m,flt:'cave'})}});
