import {start,pose,V,lerp,rot,out,bandPost,bandHand,X} from './_h_pull.js';
const p=bandPost({y:19,z:3.4,zp:7.2}),b=[bandHand(),bandHand()];
start({primary:'back',secondary:['biceps'],cam:[-26,9,-25],rects:[...p.rects,[0,-2.2,3.6,5.6]],update(r){
 pose({pelvis:V(0,4.02,0),pitch:lerp(4,-3,r),neck:lerp(-6,1,r),head:lerp(-8,0,r),clav:{e:lerp(16,-3,r),p:lerp(3,-6,r)},
  arm:(S,s)=>({G:V(lerp(1.75,2.7,r)*s,lerp(15.6,9.2,r),lerp(1.7,1.35,r)),k:V(-.75*s,0,-.65),pole:V(lerp(.8,.55,r)*s,-.8,lerp(.7,-.45,r))}),
  leg:(h,s)=>({A:V(1.35*s,.52,-4.35),pole:V(0,-1,.4),foot:rot(X,162)})});
 b[0].set(out.L,p.P);b[1].set(out.R,p.P)}});
