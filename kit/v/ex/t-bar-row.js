import {start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,tube,stackPlates,THREE,scene,hipAt,stand} from './_h_pull.js';
// T-bar machine: lever pivots on the floor behind the lifter, parallel handles stand up from the lever, plates at the far end
const PV=V(0,1.5,-9),HL=12.3,HY=1.5,HX=2.0,PZ=14.9,lev=new THREE.Group();lev.position.copy(PV);scene.add(lev);
for(const s of [1,-1])add(box(.3,1.7,.7),steel,V(.45*s,1.0,PV.z));rod(V(-.75,PV.y,PV.z),V(.75,PV.y,PV.z),.24,dark);
add(box(3.4,.42,.8),steel,V(0,.22,PV.z));add(box(.6,.42,9.6),steel,V(0,.22,-4.6));
add(box(.4,.42,PZ+.3),steel,V(0,0,PZ/2),lev);rod(V(-HX,0,HL),V(HX,0,HL),.17,steel,lev);
for(const s of [1,-1]){tube([V(HX*s,0,HL),V(HX*s,.1,HL-.75),V(HX*s,HY,HL-.75)],.12,chrome,lev);tube([V(HX*s,0,HL),V(HX*s,.1,HL+.75),V(HX*s,HY,HL+.75)],.12,chrome,lev);rod(V(HX*s,HY,HL-.8),V(HX*s,HY,HL+.8),.165,dark,lev);rod(V(.2*s,0,PZ),V(1.9*s,0,PZ),.2,chrome,lev);stackPlates(.5,s,V(0,0,PZ),1.4,2,lev)}
start({primary:'back',secondary:['biceps'],cam:[-24,15,-25],rects:[[0,PV.z,3.4,.8],[0,-4.6,.6,9.6]],update(r){
 const a=lerp(8,26.5,r);lev.quaternion.copy(rot(V(1,0,0),-a));lev.updateMatrixWorld();const G=V(0,HY,HL).applyMatrix4(lev.matrixWorld),k=V(0,0,1).applyQuaternion(lev.quaternion);
 pose({pelvis:hipAt(36,9),pitch:58,neck:-10,head:-8,clav:{e:lerp(0,-2,r),p:lerp(6,-13,r)},
  arm:(S,s)=>({G:V(HX*s,G.y,G.z),k,pole:V(.4*s,lerp(.1,.7,r),-1)}),leg:stand(1.75,8)})}});
