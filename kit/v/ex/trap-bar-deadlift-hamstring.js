import {start,hexbar,pullG,HX,V} from './_wG.js';
import {startFault} from './_c_squat_hinge.js';
// high hips, shins close to upright: the hips do the work. mistake: hips drop and knees slide forward before the pull
const bar=hexbar(),f=pullG(bar,{H:[[0,6.4,-2.95],[.45,7.75,-2.0],[1,8.55,-.05]],p:[[0,62],[.45,48],[1,0]],gz:[[0,.65],[.45,.72],[1,.5]],gx:HX,x:1.25,yaw:8,y0:3.1,k:()=>V(0,0,1),flt:{y:-2.15,z:1.1,p:-28}});
start({primary:'hamstrings',secondary:['back','glutes'],cam:[27,9,-23],cam2:[-29,9,17],setup:{cam:[31,9,14]},fault:{red:['quads','knees'],cam:[21,14,27],phase:startFault},update(r,m){f(r,m)}});
