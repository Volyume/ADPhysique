import {start,stepUp,boxRig,upPhase,relaxed} from './_i_legs.js';
start({primary:'quads',secondary:[],cam:[31,6,13],rects:boxRig(),phase:upPhase,samples:[0,.13,.3,.5,.7,1],views:[.2,.5,.8],update(r){stepUp(r,relaxed)}});
