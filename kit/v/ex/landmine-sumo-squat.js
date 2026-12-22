import {start,wide,V,D,X,rot,add,box,rod,steel,chrome,dark,plate,THREE,scene,out,upFault} from './_wE.js';
// bar turns on a floor pivot in front of the lifter, both hands cup the end of the sleeve between the legs
const PV=V(0,.75,14.2),L=13.4,LEN=5.88,bar=new THREE.Group();bar.position.copy(PV);scene.add(bar);
add(box(2.8,.3,2.2),steel,V(0,.15,PV.z));for(const s of [1,-1])add(box(.22,1.0,.8),steel,V(.42*s,.7,PV.z));rod(V(-.55,PV.y,PV.z),V(.55,PV.y,PV.z),.17,chrome);add(box(.55,.55,1.1),dark,V(0,0,-.35),bar);
rod(V(0,0,-.6),V(0,0,-L+2.9),.15,chrome,bar);rod(V(0,0,-L+2.9),V(0,0,-L+2.65),.4,steel,bar);rod(V(0,0,-L+2.65),V(0,0,-L-.35),.25,chrome,bar);
for(const [R,w,m] of [[1.15,.42,plate],[.97,.47,dark],[.45,.5,plate]])for(const q of [0,.47]){const o=add(new THREE.CylinderGeometry(R,R,w,56),m,V(0,0,-L+2.4-q),bar);o.rotation.x=Math.PI/2}
let g=V();
const arm=(S,s)=>{let z=1.5,y=5;for(let i=0;i<12;i++){y=S.y-Math.sqrt(LEN*LEN-S.x*S.x-(z-S.z)**2);z=PV.z-Math.sqrt(L*L-(y-PV.y)**2)}g=V(0,y,z);return {G:V(0,y,z+.16*s),f:V(.0,-1,.10),k:V(0,.10,1),pole:V(.5*s,-.1,-1),curl:.55}};
start({primary:'glutes',secondary:['quads','adductors'],first:'lower',cam:[27,8,-22],cam2:[25,7,22],setup:{cam:[25,7,22]},fault:{red:['knees'],cam:[21,6,28],phase:upFault(.55)},rects:[[0,PV.z,2.8,2.2]],update(r,m){wide(r,{x:3.0,yaw:36,h1:[5.0,-1.45],p:[3,24],arm,clav:{e:-3,p:4},m});
 const d=g.clone().sub(PV);bar.quaternion.copy(rot(X,Math.asin(d.y/Math.hypot(d.y,d.z))/D))}});
