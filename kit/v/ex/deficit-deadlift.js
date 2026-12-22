import {start,barbell,pullG,kp,V,add,box,dark,THREE,steel} from './_wG.js';
// standing on a low platform: the bar starts closer to the feet
const FY=.95,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5}),wood=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9});
add(box(5.6,FY-.1,4.6,.08),wood,V(0,(FY-.1)/2,.75));add(box(5.6,.1,4.6,.04),dark,V(0,FY-.05,.75));
const f=pullG(bar,{H:[[0,5.7,-2.45],[.48,8.75,-2.05],[1,8.55+FY,-.05]],p:[[0,63],[.48,55],[1,0]],gz:[[0,1.02],[.45,1.1],[1,1.24]],fy:FY,flt:{y:.25,z:-.1,p:-10,spine:42,bar:1.0}});
start({primary:'back',secondary:['quads','glutes','hamstrings'],cam:[28,9,-21],cam2:[-28,8,17],setup:{cam:[31,8,14]},fault:{red:['lower_back','upper_back'],cam:[33,8,-9],phase:kp([[0,0,0],[.04,.02,0],[.14,.2,1],[.32,.2,1],[.48,.2,0],[.68,1,0],[.73,1,0],[.985,0,0],[1,0,0]])},rects:[[0,.75,5.6,4.6]],update(r,m){f(r,m)}});
