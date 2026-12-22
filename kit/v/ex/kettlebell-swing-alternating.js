import {swing,faultSeq} from './_k_ballistic.js';
swing({mode:'alt',flt:'early',cam2:[-31,8,16],setup:{cam:[31,7,14]},fault:{red:['wrists','shoulders'],cam:[31,7,14],phase:faultSeq([[0,.85,.9],[.85,1.0,.4,0,1],[1.0,1.3,1.5,1,1],[1.3,1.7,.8,1,0],[1.7,4.7,2.9]])}});
