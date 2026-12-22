import {redArm} from './_vf.js';redArm(1);
import {swing,faultSeq} from './_k_ballistic.js';
swing({mode:'L',flt:'twist',cam2:[-31,8,16],setup:{cam:[31,7,14]},fault:{red:['lower_back','shoulders'],cam:[14,8,-32],phase:faultSeq([[0,.8,1.1,0,1],[.8,1.5,1.5,1,1],[1.5,2.0,.6,1,0],[2.0,4.7,2.8]])}});
