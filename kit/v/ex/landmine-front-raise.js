import {midFault,start,pose,V,D,lerp,rot,ss,X,stand,box,add,rod,steel,chrome,dark,plate,out,THREE,scene} from './_wF.js';
const PV=V(0,.75,17.6),L=17.35,bar=new THREE.Group();bar.position.copy(PV);scene.add(bar);
add(box(2.8,.3,2.2),steel,V(0,.15,PV.z));for(const s of [1,-1])add(box(.22,1.0,.8),steel,V(.42*s,.7,PV.z));rod(V(-.55,PV.y,PV.z),V(.55,PV.y,PV.z),.17,chrome);add(box(.55,.55,1.1),dark,V(0,0,-.35),bar);
rod(V(0,0,-.6),V(0,0,-L+3.9),.15,chrome,bar);rod(V(0,0,-L+3.9),V(0,0,-L+3.7),.38,steel,bar);rod(V(0,0,-L+3.7),V(0,0,-L-.25),.25,chrome,bar);
{const o=add(new THREE.CylinderGeometry(1.45,1.45,.36,56),plate,V(0,0,-L+3.4),bar);o.rotation.x=Math.PI/2;const q=add(new THREE.CylinderGeometry(1.22,1.22,.41,56),dark,V(0,0,-L+3.4),bar);q.rotation.x=Math.PI/2}
const end=a=>V(0,PV.y+L*Math.sin(a),PV.z-L*Math.cos(a)),a0=Math.asin(8.0/L),a1=Math.asin(12.6/L),AR=5.42;
start({cam:[-29,7,13],cam2:[23,7,27],setup:{cam:[23,7,27]},rects:[[0,PV.z,2.8,2.2]],fault:{red:['lower_back'],cam:[29,7,-19],phase:midFault(.55)},update(r,M){const b=M.bad,j=1-M.set,C=end(lerp(a0,a1,r)-.0*b);
 // the trunk gives a few degrees so that the arms stay straight on the bar's own arc
 let p=1;const go=()=>pose({pelvis:V(0,8.55-.06*b,-.12+.35*b-.45*Math.sin(Math.PI*r)*(1-b)),pitch:p,spine:13*j-19*b,neck:8*j+10*b,clav:{e:lerp(-2,4,r),p:lerp(4,8,r)},leg:stand(1.55),arm:(S,s)=>({G:V(.36*s,C.y,C.z),k:V(0,Math.sin(lerp(28,88,r)*D),Math.cos(lerp(28,88,r)*D)),pole:V(.8*s,-.8,-.3),curl:.62})});
 go();for(let i=0;i<7;i++){const d=Math.hypot(C.y-out.L.S.y,C.z-out.L.S.z);p+=(d-AR)*8;p=Math.max(-4.5-17*b,Math.min(9,p));go()}
 bar.quaternion.copy(rot(X,lerp(a0,a1,r)/D))}});
