import {redSide,start,lunge,relaxed} from './_c_squat_hinge.js';
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,19],cam2:[-14,5,34],setup:{cam:[28,5,19]},fault:{mode:'redo',red:['knees'],cam:[34,4,8]},update(r,m){lunge(r,'back',{pitch:[1,8],m,flt:'short',arm:relaxed})}});
