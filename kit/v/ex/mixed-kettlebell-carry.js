import {carry,RACK,SIDE,cleanSet,flat,mix} from './_k_ballistic.js';
// left bell racked, right bell hanging. mistake: the trunk tips towards the hanging bell
carry({primary:'abs',secondary:['traps','front_delts'],cam:[13,5,33],cam2:[-27,7,-19],setup:{cam:[13,5,33]},fault:{red:['abs','lower_back'],cam:[2,5,36]},setupPose:cleanSet,bad:{side:24,hx:-.2,nk:-2,R:{x:4.1},L:{x:1.7}},arms:{L:RACK,R:SIDE},bells:[{s:1},{s:-1,hang:1}]});
