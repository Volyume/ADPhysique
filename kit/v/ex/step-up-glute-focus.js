import {start,redSide,pair,hang,lerp,ss} from './_wE.js';
import {crate,stepFwd,upPhase} from './_wE_step.js';
const db=pair(),R=crate(0,4.75,5.2,4.6,4.4);
// one full step standing too upright, put right at the hardest point
const upright=u=>u<.24?[.46*ss(0,.24,u),ss(.05,.22,u),1]:u<.40?[.46,1,1]:u<.54?[.46,1-ss(.40,.54,u),1]:u<.74?[lerp(.46,1,ss(.54,.74,u)),0,1]:u<.76?[1,0,1]:[1-ss(.76,.985,u),0,1];
redSide(1);start({primary:'glutes',secondary:['quads'],cam:[30,6,-16],cam2:[31,6,13],setup:{cam:[31,6,13]},fault:{red:['quads'],cam:[33,6,3],phase:upright},rects:R,phase:upPhase,samples:[0,.13,.3,.5,.7,1],views:[.36,.65,1],update(r,m){stepFwd(r,hang,m,{rects:R});db()}});
