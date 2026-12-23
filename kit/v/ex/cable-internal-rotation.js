import {rotation} from './_wN9.js';
import {redArm} from './_vf.js';
redArm(1);
// cable comes from the left. mistake: the elbow leaves the ribs and the trunk turns with the handle
rotation({primary:'front_delts',secondary:['chest','back'],s:1,az:[56,-58],cam:[-13,10,33],cam2:[17,15,30],setup:{cam:[-9,8,34]},fault:{red:['elbows','shoulders'],cam:[-7,14,33]},bad:(b,r)=>({ux:.72*b*r,uz:.42*b*r,tw:-26*b*r,yaw:-9*b*r,az:20*b*r,e:5*b*r})});
