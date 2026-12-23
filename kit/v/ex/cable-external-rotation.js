import {rotation} from './_wN9.js';
import {redArm} from './_vf.js';
redArm(1);
// cable runs across the stomach from the right. mistake: the elbow drifts off the ribs and the whole arm pulls
rotation({s:-1,az:[-62,42],cam:[13,16,31],cam2:[17,10,-31],setup:{cam:[10,8,34]},fault:{red:['elbows','shoulders'],cam:[11,13,32]},bad:(b,r)=>({ux:.95*b*r,uz:-.12*b*r,e:9*b*r,fy:.12*b*r})});
