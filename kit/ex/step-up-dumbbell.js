import {start,stepUp,boxRig,upPhase,hang,dumbbell,along,out} from './_i_legs.js';
const db=[dumbbell(),dumbbell()];
start({primary:'quads',secondary:['glutes'],cam:[31,6,13],rects:boxRig(),phase:upPhase,samples:[0,.13,.3,.5,.7,1],views:[.36,.65,1],update(r){stepUp(r,hang);['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
