import {redSide,start,stepUpB,pushFault,boxRig,upPhase,rackArm,barbell,barOnBack} from './_wI.js';
const bar=barbell({plates:[[2.25,.42]],half:9.0,grip:6.5});
redSide(-1);start({primary:'quads',secondary:['glutes'],cam:[29,6,17],cam2:[-27,6,22],setup:{cam:[29,6,17]},fault:{red:['calves','knees'],cam:[32,6,-7],phase:pushFault},rects:boxRig(),phase:upPhase,samples:[0,.13,.3,.5,.7,1],views:[.36,.65,1],update(r,m){stepUpB(r,rackArm(3.8),m,{slo:0,dip:.35,clav:{e:4,p:-10}});barOnBack(bar)}});
