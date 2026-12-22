import {start,redSide,onHips,handOnHip} from './_wE.js';
import {crate,stepSide,upPhase,pushFault} from './_wE_step.js';
const R=crate(3.65,.35,4.0,3.3,5.0);
redSide(-1);start({primary:'glutes',secondary:['quads','adductors'],cam:[-17,7,29],cam2:[15,8,-31],setup:{cam:[-17,7,29]},fault:{red:['calves'],cam:[-26,5,-20],phase:pushFault},rects:R,phase:upPhase,samples:[0,.13,.3,.5,.7,1],views:[.36,.65,1],update(r,m){stepSide(r,(H,p)=>(S,s)=>handOnHip(H,s,p),m,{rects:R})}});
