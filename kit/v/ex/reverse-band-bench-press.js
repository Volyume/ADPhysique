import {benchX,barbell,bandLink,bandMat,add,box,rod,steel,V,D,rot,THREE,seq,lerp} from './_wH.js';
const XB=5.75,H=18.6,Z=-4.7,bar=barbell(),b=[];
// tall rack; a band from each side of the top beam carries part of the bar
for(const s of [1,-1]){for(const z of [-7.2,-2.2])add(box(.55,H,.55),steel,V((z<-3?4.6:5.0)*s*(z<-3?1:1.0),H/2,z<-3?-7.2:-9.4));add(box(.55,.5,7.2),steel,V(4.8*s,H-.3,-6.0));add(box(.7,.42,6),steel,V(4.8*s,.24,-8.2));rod(V(4.6*s,8.9,-6.9),V(4.6*s,8.9,-6.2),.13,steel);rod(V(4.6*s,8.9,-6.2),V(4.6*s,9.5,-6.1),.13,steel);
 const c=add(new THREE.CylinderGeometry(.24,.24,.36,28),bandMat,V(XB*s,0,0),bar);c.rotation.z=Math.PI/2;for(const q of [1,-1])b.push([s,q,bandLink(.34,.08)])}
add(box(2*XB+1.4,.45,.45),steel,V(0,H-.75,Z));add(box(10.2,.5,.55),steel,V(0,H-.3,-9.4));add(box(9.4,.4,.5),steel,V(0,.6,-9.4));
benchX(bar,{noRack:true,cam:[25,12,24],cam2:[-22,15,24],setup:{cam:[-25,15,22]},rects:[[4.8,-8.2,.7,6],[-4.8,-8.2,.7,6]],bad:(x,r)=>({z:-.3*x,p:7*x,e:3*x,tip:.0,pole:[0,.5*x,-.6*x]}),
 fault:{red:['triceps','shoulders'],cam:[21,13,22],phase:seq([[0,1,1.4,0,0],[1,.40,.45,0,.5],[.40,.30,.7,.5,1],[.30,.34,.45,1,1],[.34,.29,.45,1,1],[.29,0,1.0,1,0],[0,0,.2,0,0],[0,1,1.2,0,0],[1,1,.1,0,0],[1,0,1.0,0,0]])},after:G=>b.forEach(([s,q,o])=>o.set(V(XB*s,G.y-.02,G.z+.21*q),V(XB*s,H-.55,Z+.26*q),V(0,0,1)))});
