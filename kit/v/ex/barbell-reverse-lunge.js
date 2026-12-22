import {redSide,start,barbell,lungeW,rackArm,barOnBack} from './_wC.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.5});
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[29,5,17],cam2:[-16,5,33],setup:{cam:[29,5,17]},fault:{red:['ankles','knees'],cam:[33,3,9]},update(r,m){lungeW(r,'back',{pitch:[6,10],neck:-4,m,flt:'heel',load:true,clav:{e:4,p:-10},arm:rackArm(3.8)});barOnBack(bar)}});
