import {start,pose,V,Q,D,lerp,rot,ss,rod,add,box,steel,dark,chrome,plate,THREE,scene,LEGS,X} from './_wD.js';
// side-on to a floor pivot on the right. the bar end sweeps on an arc from the breastbone to arm's length
const HY=3.9,GY=HY+4.35,PV=V(-10.6,.75,3.75),g=new THREE.Group();g.position.copy(PV);scene.add(g);
add(box(2.2,.3,2.8),steel,V(PV.x,.15,PV.z));for(const s of [1,-1])add(box(.8,1.0,.22),steel,V(PV.x,.7,PV.z+.42*s));rod(V(PV.x,PV.y,PV.z-.55),V(PV.x,PV.y,PV.z+.55),.17,chrome);add(box(1.1,.55,.55),dark,V(.35,0,0),g);
const L=Math.hypot(PV.x,GY-PV.y,1.85);
rod(V(.6,0,0),V(L-2.4,0,0),.15,chrome,g);rod(V(L-2.4,0,0),V(L-2.2,0,0),.4,steel,g);rod(V(L-2.2,0,0),V(L+1.15,0,0),.25,chrome,g);
const leg=LEGS.half.legs(-1);
const at=z=>{const dz=z-PV.z,h=Math.sqrt(L*L-dz*dz),a=Math.atan2(GY-PV.y,-PV.x);return V(PV.x+h*Math.cos(a),PV.y+h*Math.sin(a),z)};
start({primary:'abs',secondary:['front_delts','chest'],cam:[17,6,33],cam2:[-22,8,28],setup:{cam:[17,6,33]},fault:{red:['hips','shoulders'],cam:[8,13,33]},rects:[[PV.x,PV.z,2.2,2.8]],update(r,m){const b=m.bad,q=1-m.set,z=lerp(1.95,5.55,r)+1.0*q-1.3*b,C=at(z),u=C.clone().sub(PV).normalize();g.quaternion.setFromUnitVectors(X,u);
 const yw=-12*b-4*q,tw=-25*b-8*q;
 pose({pelvis:V(0,HY,0),yaw:yw,twist:tw,pitch:3,spine:12*q,neck:-2+6*q,clav:{e:-2,p:lerp(2,10,r)},leg:(H,s)=>leg(H,s,.35),arm:(S,s)=>({G:C.clone().addScaledVector(u,.50*s+.1),k:u.clone().multiplyScalar(-s),pole:V(s*lerp(.9,.7,r),-1,-.25)})})}});
