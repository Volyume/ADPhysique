import {reach,jerk,start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,tube,stackPlates,THREE,scene,incline} from './_b_pull.js';
const I=incline({a:40,y:7.1,twin:.85,lo:.75,post:1.05,base:[-6.3,4.4]}),PV=V(0,3.1,-4.0);
add(box(.3,2.9,.6),steel,V(.45,1.8,PV.z));add(box(.3,2.9,.6),steel,V(-.45,1.8,PV.z));add(box(1.7,.42,.6),steel,V(0,.24,PV.z));rod(V(-.7,PV.y,PV.z),V(.7,PV.y,PV.z),.24,dark);
const lev=new THREE.Group();lev.position.copy(PV);scene.add(lev);const HZ=8.2,HY=1.4,HX=2.6,PZ=11.7;
add(box(.4,.42,PZ+.3),steel,V(0,0,PZ/2),lev);rod(V(-HX,0,HZ),V(HX,0,HZ),.17,steel,lev);
for(const s of [1,-1]){tube([V(HX*s,0,HZ),V(HX*s,.1,HZ-.75),V(HX*s,HY,HZ-.75)],.12,chrome,lev);tube([V(HX*s,0,HZ),V(HX*s,.1,HZ+.75),V(HX*s,HY,HZ+.75)],.12,chrome,lev);rod(V(HX*s,HY,HZ-.8),V(HX*s,HY,HZ+.8),.165,dark,lev);rod(V(.2*s,0,PZ),V(1.7*s,0,PZ),.2,chrome,lev);stackPlates(.5,s,V(0,0,PZ),1.35,2,lev)}
const ft=rot(V(1,0,0),I.p),fn=V(0,-1,0).applyQuaternion(ft),A=s=>V(1.45*s,I.H.y,0).addScaledVector(I.T,-7.55);
for(const s of [1,-1]){const o=add(box(1.7,.22,3.4,.08),steel,A(s).addScaledVector(fn,.84).add(V(0,0,.6).applyQuaternion(ft)));o.quaternion.copy(ft)}
{const c=A(1).addScaledVector(fn,1.05);rod(V(-2.2,c.y,c.z),V(2.2,c.y,c.z),.17,steel);for(const s of [1,-1])rod(V(.85*s,.3,-6.3),V(.85*s,c.y,c.z),.17,steel)}
start({primary:'back',secondary:['biceps'],cam:[-25,14,-22],cam2:[27,9,-22],setup:{cam:[-33,8,2]},fault:{red:['lower_back','shoulders'],phase:jerk(.55)},rects:[...I.rects,[0,-6.4,4,1.8]],update(r,m){const b=m.bad,q=1-m.set;
 const a=lerp(-.5,26.5,r);lev.quaternion.copy(rot(V(1,0,0),-a));lev.updateMatrixWorld();const G=V(0,HY,HZ).applyMatrix4(lev.matrixWorld),k=V(0,0,1).applyQuaternion(lev.quaternion);
 pose({pelvis:I.H,pitch:I.p-15*b-15*q,spine:-10*b,neck:-6+4*q-8*b,head:-4,clav:{e:lerp(1,-2,r),p:lerp(8,-13,r)},
  arm:(S,s)=>reach({G:V(HX*s,G.y,G.z),k,pole:V(.45*s,lerp(.1,.7,r),-1)},q,{G:S.clone().add(V(.75*s,-4.4,.9))}),leg:(H,s)=>({A:A(s),pole:V(.15*s,-.4,1),foot:ft})})}});
