import {start,lunge,relaxed} from './_c_squat_hinge.js';
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,19],update(r){lunge(r,'back',{pitch:[1,8],arm:relaxed})}});
