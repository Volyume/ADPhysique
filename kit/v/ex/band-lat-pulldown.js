import {D,start,pose,V,lerp,rot,out,bandPost,bandHand,X} from './_h_pull.js';
const p=bandPost({y:19,z:3.4,zp:7.2}),bnd=[bandHand(),bandHand()];
start({primary:'back',secondary:['biceps'],cam:[-26,9,-25],cam2:[28,7,-22],setup:{cam:[-33,6,8]},fault:{red:['biceps','elbows']},rects:[...p.rects,[0,-2.2,3.6,5.6]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:q?V(0,.53+3.49*Math.cos(50*q*D),-3.49*Math.sin(50*q*D)):V(0,4.02,0),pitch:lerp(4,-3,r)+14*q+5*b,neck:lerp(-6,1,r),head:lerp(-8,0,r),clav:{e:lerp(16,-3,r)+17*b,p:lerp(3,-6,r)+16*b},
  arm:(S,s)=>({G:V((lerp(1.75,2.7,r)-.5*b)*s,lerp(15.6,9.2,r)+1.5*b-2.2*q,lerp(1.7,1.35,r)+1.2*b-.6*q),k:V(-.75*s,0,-.65),pole:V(lerp(.8,.55,r)*s,-.8,lerp(.7,-.45,r)+1.4*b)}),
  leg:(h,s)=>({A:V(1.35*s,.52,-4.35),pole:V(0,-1,.4),foot:rot(X,162)})});
 bnd[0].set(out.L,p.P);bnd[1].set(out.R,p.P)}});
