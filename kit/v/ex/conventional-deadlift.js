import {midFault,start,barbell,pull} from './_i_legs.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5});
const f=pull(bar,{H:[[0,5.5,-2.4],[.45,7.85,-2.0],[1,8.55,-.05]],p:[[0,58],[.45,53],[1,0]],gz:[[0,1.0],[.45,1.1],[1,1.24]],gx:2.45,x:1.1,yaw:8,pole:.08,flt:{y:.1,z:-.1,p:-12,spine:44,bar:1.15}});
start({primary:'back',secondary:['quads','glutes','hamstrings'],cam:[28,8,-22],cam2:[-28,8,-22],setup:{cam:[31,8,14]},fault:{red:['lower_back','upper_back'],cam:[32,7,-14],phase:midFault(.38)},update(r,m){f(r,m)}});
