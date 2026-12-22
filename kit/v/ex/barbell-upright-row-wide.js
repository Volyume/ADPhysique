import {start,pose,V,lerp,ss,barbell,stand} from './_wG.js';
import {startFault} from './_c_squat_hinge.js';
import {slouch} from './_c_squat_hinge.js';
const bar=barbell({plates:[[1.45,.36]],half:8.6,grip:6.3});
// wide hands, elbows lead out to the sides. Mistake: hands close together
start({primary:'back',secondary:['traps','rear_delts'],cam:[19,8,-31],cam2:[17,6,32],setup:{cam:[27,6,20]},fault:{red:['wrists'],cam:[14,6,33],phase:startFault},update(r,m){const b=m.bad,q=1-m.set,sl=slouch(q),gx=lerp(4.1,.62,b);let G;
 pose({pelvis:V(0,8.55,0),pitch:lerp(4,0,r)+sl.pitch,spine:sl.spine,neck:sl.neck,head:sl.head,clav:{e:lerp(-3,6,r)+4*b*r,p:lerp(3,-4,r)+sl.p*.5},
  arm:(S,s)=>{const y0=S.y-Math.sqrt(5.98**2-(gx-2.17)**2-.9),y1=S.y-lerp(2.35,1.0,b);G=V(0,lerp(y0,y1,r),lerp(1.3,1.62,Math.sin(Math.PI*r/2)));return {G:V(gx*s,G.y,G.z),k:V(-s,0,0),pole:V(1.0*s,lerp(.1,.55,r),lerp(-.8,.0,r)),curl:1}},leg:stand(1.35)});
 bar.position.set(0,G.y,G.z)}});
