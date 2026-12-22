import {start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,plate,vinyl,THREE,scene,link,Q} from './_g_press.js';
import {tk,plateDisc} from './_f_glutes_core_neck.js';
import * as VA from './_va.js';
const Y=10.6,X=2.95,X1=V(1,0,0);
for(const s of [1,-1]){rod(V(X*s,Y,-3.6),V(X*s,Y,3.0),.17,chrome);rod(V(X*s,Y,-.9),V(X*s,Y,1.6),.2,dark);for(const z of [-3.4,2.8])add(box(.5,Y,.5),steel,V(X*s,Y/2,z));add(box(.7,.42,8.6),steel,V(X*s,.23,-.3))}
add(box(5.9,.45,.6),steel,V(0,.24,-4.3));add(box(5.9,.45,.5),steel,V(0,2.2,-3.4));
// dip belt: strap round the hips, chain down between the thighs, plate
const belt=new THREE.Group();scene.add(belt);{const t=add(new THREE.CylinderGeometry(1,1,.75,64,1,true),vinyl(),null,belt);t.material.side=THREE.DoubleSide;t.scale.set(1.70,1,1.16)}
const pl=plateDisc(1.35,.3),ch=[link(.07,chrome),link(.07,chrome)];
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[21,4,31],cam2:[-32,6,17],setup:{cam:[-32,6,17]},fault:{red:['triceps','shoulders'],cam:[35,5,12]},follow:0,rects:[[X,-.3,.7,8.6],[-X,-.3,.7,8.6],[0,-4.3,5.9,.6]],update(r,M){const x=M.bad,j=1-M.set;
 const w=VA.ss(.45,1,j),fl=VA.ss(0,.6,j),P=V(0,lerp(11.0,8.75,r)-2.45*w,lerp(-.75,-1.45,r)+.95*x),pt=lerp(16,34,r)-32*x*r-12*j;
 pose({pelvis:P,pitch:pt,neck:lerp(-6,-14,r)+14*x,head:-4,clav:{e:lerp(-4,8,r),p:lerp(4,-4,r)},arm:(S,s)=>({G:V(X*s,Y,.3),f:V(s*.72,-.7,.05),k:V(0,.05,1),gr:.62,pole:V(s*.75,.1,-1),curl:.95}),
  leg:(H,s)=>{const L=s>0;return VA.unfold(fl,w,s,V(L?-.62:.62,H.y-(L?2.3:3.2),H.z-4.3),L?62:70,H,V(1.1*s,.71,-.6))}});
 belt.position.copy(P).add(tk(1.0,.05,pt));belt.quaternion.copy(rot(X1,pt));
 const a=s=>P.clone().add(tk(.85,1.12,pt)).add(V(.55*s,0,0)),c=V(0,a(1).y-3.6,a(1).z+.15);pl.position.copy(c);[1,-1].forEach((s,i)=>ch[i].set(a(s),c.clone().add(V(.12*s,.2,0))))}});
