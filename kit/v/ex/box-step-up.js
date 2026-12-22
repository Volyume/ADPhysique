import {pushFault,redSide,start,stepUp,boxRig,upPhase,relaxed} from './_i_legs.js';
redSide(-1);start({primary:'quads',secondary:[],cam:[31,6,13],cam2:[-26,6,24],setup:{cam:[31,6,13]},fault:{red:['calves','knees'],cam:[33,6,-4],phase:pushFault},rects:boxRig(),phase:upPhase,samples:[0,.13,.3,.5,.7,1],views:[.2,.5,.8],update(r,m){stepUp(r,relaxed,m)}});
