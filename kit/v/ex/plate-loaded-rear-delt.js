import {rearSweep} from './_wN9.js';
// mistake: the chest leaves the pad and the trunk leans back, a row
rearSweep({load:true,cam:[-23,11,-28],cam2:[27,8,-25],fault:{red:['lower_back'],cam:[-34,8,-7]},bad:(b,r)=>({z:-.15*b,pt:-15*b*r,sp:-3*b*r,a:-10*b*r,nk:8*b*r,el:.7*b*r})});
