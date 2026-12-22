import {redSide,start,V,barbell,lunge,rackArm,barOnBack} from './_c_squat_hinge.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.5});
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,5,21],cam2:[-20,5,28],setup:{cam:[28,5,19]},fault:{red:['knees'],cam:[7,5,34]},update(r,m){lunge(r,'split',{pitch:[7,9],m,flt:'cave',bar:true,neck:-4,arm:rackArm(3.8)});barOnBack(bar)}});
