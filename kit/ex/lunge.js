import {start,lunge,relaxed} from './_i_legs.js';
start({primary:'quads',secondary:[],first:'lower',cam:[28,5,19],update(r){lunge(r,'fwd',{pitch:[1,5],arm:relaxed})}});
