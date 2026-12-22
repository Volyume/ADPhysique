import {start,barbell,lunge,rackArm,barOnBack} from './_c_squat_hinge.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.5});
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,5,19],update(r){lunge(r,'fwd',{pitch:[6,9],neck:-4,arm:rackArm(3.8)});barOnBack(bar)}});
