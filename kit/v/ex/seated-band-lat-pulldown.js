import {start,pose,V,lerp,out,box,add,steel,vinyl,bandPost,bandHand} from './_h_pull.js';
const p=bandPost({y:19.6,z:1.9,zp:6.8}),bnd=[bandHand(),bandHand()];
add(box(3.2,.6,3.2,.24),vinyl(),V(0,4.42,-.1));for(const x of [1.2,-1.2])for(const z of [-1.3,1.1])add(box(.35,4.1,.35),steel,V(x,2.05,z));for(const x of [1.2,-1.2])add(box(.3,.3,2.4),steel,V(x,1.2,-.1));
start({primary:'back',secondary:[],cam:[-27,8,-24],cam2:[29,7,-20],setup:{cam:[-34,6,12]},fault:{red:['lower_back','hips']},rects:[...p.rects,[1.2,-.1,.4,2.8],[-1.2,-.1,.4,2.8]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,5.6,0),pitch:lerp(-1,-6,r)-30*b,spine:30*q,neck:lerp(-5,1,r)+12*b+8*q,head:lerp(-8,0,r),clav:{e:lerp(16,-3,r),p:lerp(1,-7,r)},
  arm:(S,s)=>({G:V(lerp(3.3,3.75,r)*s,lerp(16.95,11.0,r)-1.3*b-1.4*q,lerp(1.2,.75,r)-1.7*b+.5*q),k:V(-s,0,-.12),pole:V(s,-.6,lerp(.5,-.45,r))}),leg:(H,s)=>({A:V(1.7*s,.71,2.9),pole:V(.15*s,1,.9)})});
 bnd[0].set(out.L,p.P);bnd[1].set(out.R,p.P)}});
