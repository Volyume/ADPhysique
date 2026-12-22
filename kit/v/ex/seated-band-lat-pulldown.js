import {start,pose,V,lerp,out,box,add,steel,vinyl,bandPost,bandHand} from './_h_pull.js';
const p=bandPost({y:19.6,z:1.9,zp:6.8}),b=[bandHand(),bandHand()];
add(box(3.2,.6,3.2,.24),vinyl(),V(0,4.42,-.1));for(const x of [1.2,-1.2])for(const z of [-1.3,1.1])add(box(.35,4.1,.35),steel,V(x,2.05,z));for(const x of [1.2,-1.2])add(box(.3,.3,2.4),steel,V(x,1.2,-.1));
start({primary:'back',secondary:[],cam:[-27,8,-24],rects:[...p.rects,[1.2,-.1,.4,2.8],[-1.2,-.1,.4,2.8]],update(r){
 pose({pelvis:V(0,5.6,0),pitch:lerp(-1,-6,r),neck:lerp(-5,1,r),head:lerp(-8,0,r),clav:{e:lerp(16,-3,r),p:lerp(1,-7,r)},
  arm:(S,s)=>({G:V(lerp(3.3,3.75,r)*s,lerp(16.95,11.0,r),lerp(1.2,.75,r)),k:V(-s,0,-.12),pole:V(s,-.6,lerp(.5,-.45,r))}),leg:(H,s)=>({A:V(1.7*s,.71,2.9),pole:V(.15*s,1,.9)})});
 b[0].set(out.L,p.P);b[1].set(out.R,p.P)}});
