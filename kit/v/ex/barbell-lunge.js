import {redSide,start,barbell,lunge,rackArm,barOnBack} from './_c_squat_hinge.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.5});
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,19],cam2:[-14,5,34],setup:{cam:[28,5,19]},fault:{mode:'redo',red:['knees'],cam:[34,4,8]},update(r,m){lunge(r,'fwd',{pitch:[6,9],neck:-4,m,flt:'short',bar:true,arm:rackArm(3.8)});barOnBack(bar)}});
