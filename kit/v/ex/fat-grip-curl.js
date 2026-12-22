import {thickCurl,barbell,add,dark,V,THREE,keepAmber} from './_wL.js';
keepAmber({12:'1.'});
// normal bar with two thick rubber sleeves under the hands
const bar=barbell({plates:[[1.75,.4]],half:8.6,grip:5.6}),m=new THREE.MeshStandardMaterial({color:'#4a463f',roughness:.85});for(const s of [1,-1])for(const [r,w] of [[.31,1.75],[.335,.12]]){const o=add(new THREE.CylinderGeometry(r,r,w,40),m,V(2.4*s,0,0),bar);o.rotation.z=Math.PI/2;if(w<1){o.position.x=(2.4+.85)*s;const p=add(new THREE.CylinderGeometry(r,r,w,40),m,V((2.4-.85)*s,0,0),bar);p.rotation.z=Math.PI/2}}
thickCurl({bar,gp:.45});
