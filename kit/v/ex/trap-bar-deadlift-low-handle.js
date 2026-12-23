import {start,hexbar,pullG,HX,V} from './_wG.js';
import {rod,steel} from '../kit.js';
import {midFault} from './_c_squat_hinge.js';
// handles in line with the sleeves: the hands start a plate radius from the floor
const bar=hexbar({dh:0});for(const s of [1,-1])for(const d of [1,-1])rod(V(HX*s,0,.9*d),V(HX*s,0,1.5*d),.17,steel,bar);
const f=pullG(bar,{H:[[0,4.4,-2.6],[.45,7.05,-1.75],[1,8.55,-.05]],p:[[0,45],[.45,33],[1,0]],gz:[[0,.55],[.45,.6],[1,.4]],gx:HX,x:1.25,yaw:9,pole:.16,y0:2.25,k:()=>V(0,0,1),flt:{y:2.2,z:-.15,p:31}});
start({primary:'quads',secondary:[],cam:[30,9,17],cam2:[-27,10,20],setup:{cam:[30,9,17]},fault:{red:['hips','lower_back'],cam:[33,7,-7],phase:midFault(.2)},update(r,m){f(r,m)}});
