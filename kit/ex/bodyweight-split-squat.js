import {start,lunge,relaxed} from './_c_squat_hinge.js';
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,5,20],update(r){lunge(r,'split',{pitch:[3,6],arm:relaxed})}});
