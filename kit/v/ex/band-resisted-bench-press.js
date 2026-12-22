import {benchBar,barbell,bandLink,bandMat,add,box,steel,rod,V,THREE,seq} from './_wB.js';
const bar=barbell({half:10.4,plates:[[2.25,.42]]}),X=8.1,Z=-4.6,b=[];
// a band loop from a low anchor on the floor up and over each bar end
for(const s of [1,-1]){add(box(2.0,.35,2.8),steel,V(X*s,.18,Z));for(const q of [1,-1]){rod(V(X*s-.6,.7,Z+.75*q),V(X*s+.6,.7,Z+.75*q),.13,steel);for(const e of [-.5,.5])rod(V(X*s+e,.3,Z+.75*q),V(X*s+e,.7,Z+.75*q),.11,steel);b.push([s,q,bandLink(.34,.08)])}
 const c=add(new THREE.CylinderGeometry(.30,.30,.34,28),bandMat,V(X*s,0,0),bar);c.rotation.z=Math.PI/2}
benchBar(bar,{rects:[[X,Z,2,2.8],[-X,Z,2,2.8]],driftTop:2.0,cam:[23,16,23],cam2:[-22,12,24],scam:[-25,15,22],fault:{red:['shoulders'],cam:[13,31,3],phase:seq([[0,1,1.5,0,0],[1,.35,.9,0,1],[.35,.35,1.0,1,1],[.35,.35,.8,1,0],[.35,0,.8,0,0],[0,0,.3,0,0],[0,1,1.4,0,0],[1,1,.15,0,0],[1,0,1.0,0,0]])}},G=>b.forEach(([s,q,o])=>o.set(V(X*s,.72,Z+.75*q),V(X*s,G.y+.05,G.z+.27*q),V(0,0,1))));
