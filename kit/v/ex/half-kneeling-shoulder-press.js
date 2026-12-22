import {start,pose,V,lerp,rot,Y,dbPress,dumbbell,along,VA,out,toe,redSide} from './_wF.js';
import {relaxedOut} from './_l_kb.js';
const d=dumbbell(),q=toe(V(1.05,.71,0),1,74,2),zr=-4.3-q.A.z;
start({secondary:['triceps','abs'],cam:[21,4,31],cam2:[-26,5,25],setup:{cam:[-26,5,25]},rects:[[1.05,-1.6,1.1,4.4]],fault:{red:['abs','lower_back'],cam:[3,4,36]},update(r,M){const b=M.bad,j=1-M.set;
 pose({pelvis:V(1.0*b,3.86-.14*b,0),roll:7*b,side:13*b,spine:18*j,neck:10*j,clav:{L:{e:lerp(1,17,r)},R:{e:-2}},arm:(S,s)=>s>0?VA.curlUp(dbPress(r)(S,s),s,j,V(3.2,3.7,1.0),1.4):relaxedOut(S,s,20),
  leg:(H,s)=>s>0?{...toe(V(1.05,.71,zr),1,74,2),pole:V(0,-.4,1)}:{A:V(-1.2,.71,3.55),pole:V(-.08,1,.6),foot:rot(Y,-4)}});along(d,out.L.G,out.L.k)}});
