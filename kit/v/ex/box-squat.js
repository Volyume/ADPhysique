import {start,V,lerp,ss,sq,barbell,rackArm,barOnBack,hip,add,box,dark,THREE,seq,pausePh} from './_wI.js';
// sits right back onto a box, short pause with the tension held, drives up
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5}),bot=hip(17,90),TOP=bot.y-.86,ZB=-2.75,mat=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9});
add(box(4.6,TOP-.2,3.6,.08),mat,V(0,(TOP-.2)/2,ZB));add(box(4.7,.22,3.7,.06),dark,V(0,TOP-.11,ZB));for(const s of [1,-1])add(box(.06,.45,1.2,.02),dark,V(2.3*s,TOP*.66,ZB));
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',phase:pausePh(1.9,.8,1.15),reps:1.1,cam:[30,6,18],cam2:[-26,6,24],setup:{cam:[30,6,18]},fault:{red:['lower_back'],cam:[27,7,-21],phase:seq([[0,.5,1.0],[.5,1,.35,0,1],[1,1,1.2,1,1],[1,1,.9,1,0],[1,0,1.1],[0,0,.1],[0,1,1.4],[1,1,.35],[1,0,.9],[0,0,.1]])},rects:[[0,ZB,4.7,3.7]],update(r,m){const b=m.bad;
 sq(r,m,{x:2.05,yaw:20,kp:.42,sh:[1,17],th:[4,90],dip:.6,barZ:[-.15,.35],dy:-.16*b,dz:-.2*b,dp:-9*b,spine:36*b,nk:12*b,clav:{e:4,p:-10},arm:rackArm(3.8)});barOnBack(bar)}});
