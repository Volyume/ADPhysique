import {start,hexbar,pullG,HX,V} from './_wG.js';
import {midFault} from './_c_squat_hinge.js';
const bar=hexbar(),f=pullG(bar,{H:[[0,5.1,-2.85],[.45,7.35,-1.75],[1,8.55,-.05]],p:[[0,43],[.45,33],[1,0]],gz:[[0,.7],[.45,.7],[1,.45]],gx:HX,x:1.25,yaw:8,y0:3.1,k:()=>V(0,0,1),flt:{y:1.75,z:-.35,p:27}});
start({primary:'back',secondary:['quads','glutes','hamstrings'],cam:[27,9,-23],cam2:[-29,9,17],setup:{cam:[31,9,14]},fault:{red:['hips','lower_back'],cam:[33,7,-7],phase:midFault(.2)},update(r,m){f(r,m)}});
