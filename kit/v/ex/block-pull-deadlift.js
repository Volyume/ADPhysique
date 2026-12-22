import {start,barbell,pullW,kp,V,box,add,dark,THREE} from './_wA.js';
const BH=1.9,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5}),wood=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9});
for(const s of [1,-1])for(const i of [0,1]){add(box(2.6,BH/2-.04,5.0,.07),wood,V(7.1*s,BH/4+i*BH/2,1.05));add(box(2.64,.07,5.04,.03),dark,V(7.1*s,BH/2*(i+1)-.03,1.05))}
const f=pullW(bar,{H:[[0,6.75,-2.35],[.4,7.95,-1.9],[1,8.55,-.05]],p:[[0,56],[.4,49],[1,0]],gz:[[0,1.12],[.4,1.2],[1,1.24]],y0:2.25+BH,flt:{y:.2,z:-.1,p:-3,spine:32,bar:.75}});
start({primary:'back',secondary:['glutes','hamstrings'],cam:[28,8,-22],cam2:[-28,8,-22],setup:{cam:[31,8,14]},fault:{red:['lower_back','upper_back'],cam:[32,7,-13],phase:kp([[0,0,0],[.03,0,0],[.11,.42,1],[.30,.42,1],[.46,.42,0],[.66,1,0],[.72,1,0],[.985,0,0],[1,0,0]])},rects:[[7.1,1.05,2.6,5],[-7.1,1.05,2.6,5]],update(r,m){f(r,m)}});
