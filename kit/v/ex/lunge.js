import {redSide,start,lunge,relaxed} from './_i_legs.js';
redSide(1);start({primary:'quads',secondary:[],first:'lower',cam:[28,5,19],cam2:[-24,5,24],setup:{cam:[28,5,19]},fault:{red:['knees'],cam:[7,5,34]},update(r,m){lunge(r,'fwd',{pitch:[1,5],m,flt:'cave',arm:relaxed})}});
