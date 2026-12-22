import {redSide,start,lunge,relaxed} from './_c_squat_hinge.js';
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,5,20],cam2:[-14,5,34],setup:{cam:[28,5,19]},fault:{red:['ankles','knees'],cam:[34,4,8]},update(r,m){lunge(r,'split',{pitch:[3,6],m,flt:'heel',arm:relaxed})}});
