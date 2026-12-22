import {twistSit,medBall,ballArm,V,rot,Y} from './_wJ.js';
// ball tapped down beside each hip, feet lifted. mistake: thrown from side to side
const b=medBall(1.1);
twistSit({C0:[0,4.6,.2],C1:[3.45,1.12,-1.55],rush:1,cam:[19,8,30],cam2:[-26,10,19],fault:{red:['lower_back','shoulders'],cam:[13,9,32]},arm:(C,r)=>{const R=rot(Y,r*52);return ballArm(C,b.R,{ex:V(1,0,0).applyQuaternion(R),back:.25,R0:R})},place:C=>{b.position.copy(C);b.shade()}});
