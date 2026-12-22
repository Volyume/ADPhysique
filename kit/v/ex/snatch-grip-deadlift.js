import {start,barbell,pullG,kp} from './_wG.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:10,grip:6.6});
const f=pullG(bar,{H:[[0,4.75,-2.6],[.48,7.6,-2.0],[1,8.55,-.05]],p:[[0,58],[.48,53],[1,0]],gz:[[0,1.05],[.45,1.08],[1,1.22]],gx:4.7,x:1.2,yaw:10,pole:.18,flt:{y:.15,z:-.1,p:-6,spine:34,bar:.9,cp:17,ce:7}});
start({primary:'back',secondary:['glutes','hamstrings'],cam:[24,11,-25],cam2:[-27,7,21],setup:{cam:[29,8,18]},fault:{red:['shoulders','upper_back'],cam:[31,9,-14],phase:kp([[0,0,0],[.03,0,0],[.13,.18,1],[.32,.18,1],[.48,.18,0],[.68,1,0],[.73,1,0],[.985,0,0],[1,0,0]])},update(r,m){f(r,m)}});
