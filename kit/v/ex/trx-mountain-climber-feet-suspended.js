import {hung,footAt,ay,A0,rot,V,X,lerp,drive,wrongFirst} from './_wJ.js';
// r > 0: left knee drives in, r < 0: right knee. mistake: the hips hop with every drive
const f=drive(3);
hung({secondary:['quads','front_delts'],reps:3,phase:t=>f(t%4.7),samples:[0,.5,1,-.5,-1],views:[0,1,-1],fault:{red:['hips'],cam:[34,4,4],phase:wrongFirst(drive(5))},
 hip:(r,m)=>{const a=Math.abs(r);return {y:(.15+2.3*m.bad)*a,sp:9*a+12*m.bad*a,nk:3*a}},
 leg:(H,s,r,m)=>{const u=Math.max(0,r*s),z1=lerp(A0.z,-2.4,u),z=Math.max(z1,m.bad>0?footAt(H,7.9).z:-99);return {A:V(.8*s,ay(z),z),foot:rot(X,lerp(118,128,u)),pole:V(.05*s,-1,lerp(0,1.2,u))}}});
