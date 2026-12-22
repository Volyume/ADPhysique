import {start,pose,V,lerp,rot,out,link,add,THREE,BM,bandHand,X} from './_h_pull.js';
const A0=s=>V(1.0*s,.8,7.6),W=s=>V(1.6*s,1.6,8.4),b=[bandHand(.11),bandHand(.11)],w=link(.11,BM);
w.set(W(1).add(V(0,0,.05)),W(-1).add(V(0,0,.05)));for(const s of [1,-1])add(new THREE.SphereGeometry(.13,16,12),BM,W(s).add(V(0,0,.05)));
start({primary:'back',secondary:[],cam:[-28,13,-19],rects:[[0,.2,3.2,2.6],[1,4,1.2,7],[-1,4,1.2,7]],update(r){
 pose({pelvis:V(0,.87,0),pitch:lerp(3,-3,r),neck:lerp(-2,1,r),clav:{e:lerp(1,-3,r),p:lerp(11,-12,r)},
  arm:(S,s)=>({G:V(lerp(1.5,2.5,r)*s,lerp(4.75,4.15,r),lerp(6.35,.95,r)),k:V(-.1*s,1,lerp(0,.2,r)),pole:V(lerp(.35,.25,r)*s,-1,lerp(-.3,-1,r))}),
  leg:(H,s)=>({A:A0(s),pole:V(.1*s,1,.1),foot:rot(X,-82)})});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'];b[i].set({G:o.G,k:o.k.clone().negate()},W(s),.5)})}});
