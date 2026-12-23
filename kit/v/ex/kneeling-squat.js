import {start,pose,V,D,lerp,ss,rot,X,pad,bx,steel,barbell,rackArm,barOnBack,barPitch,DIM} from './_wI.js';
const KY=1.2,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});pad(4.4,.55,5.4,0,.33,-1.55);bx(4.2,.14,5.2,steel,0,.07,-1.55);
// thigh leans back from the knees; the bar stays over the shins
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[28,7,20],cam2:[29,8,-19],setup:{cam:[28,7,20]},fault:{red:['lower_back'],cam:[27,8,-21]},rects:[[0,-1.55,4.4,5.4]],update(r,m){const b=m.bad,q=1-m.set,a=(lerp(3,61,r)+34*q+13*b)*D,H=V(0,KY+(DIM.LT-.01)*Math.cos(a),-(DIM.LT-.01)*Math.sin(a)),p=barPitch(H.z,lerp(-.75,-1.35,r)-.5*q)-5*b;
 pose({pelvis:H,pitch:p,spine:26*b+3*q,neck:-p*.45-4*b,head:-p*.2,clav:{e:4,p:-10},arm:rackArm(3.8),leg:(h,s)=>({A:V(1.35*s,1.10,-DIM.LS+.03),pole:V(.12*s,-1,1),foot:rot(X,152)})});barOnBack(bar)}});
