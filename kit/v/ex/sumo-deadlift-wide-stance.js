import {start,barbell,midFault} from './_wE.js';
import {pull} from './_i_legs.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5});
const f=pull(bar,{H:[[0,4.95,-2.45],[.45,6.75,-1.5],[1,8.04,-.03]],p:[[0,49],[.45,41],[1,0]],gz:[[0,.95],[.45,1.1],[1,1.22]],gx:1.5,x:3.75,yaw:42,pole:1.05,flt:{y:1.0,z:-.75,p:22,spine:10,bar:.05}});
start({primary:'glutes',secondary:['hamstrings','quads'],cam:[17,8,-31],cam2:[-14,7,33],setup:{cam:[14,8,33]},fault:{red:['hips','lower_back'],cam:[32,7,-14],phase:midFault(.25)},update(r,m){f(r,m)}});
