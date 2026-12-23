import {pushFault,redSide,start,stepUp,boxRig,upPhase,hang,dumbbell,along,out} from './_wI.js';
const db=[dumbbell(),dumbbell()];
redSide(-1);start({primary:'quads',secondary:['glutes'],cam:[27,6,20],cam2:[-29,6,17],setup:{cam:[27,6,20]},fault:{red:['calves','knees'],cam:[33,6,-4],phase:pushFault},rects:boxRig(),phase:upPhase,samples:[0,.13,.3,.5,.7,1],views:[.36,.65,1],update(r,m){stepUp(r,hang,m);['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
