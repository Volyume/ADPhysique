const steel=new THREE.MeshPhysicalMaterial({specularIntensity:.4,color:'#605d56',roughness:.93,metalness:.1}),dark=new THREE.MeshStandardMaterial({color:'#3b3934',roughness:.65,metalness:.25}),
 chrome=new THREE.MeshStandardMaterial({color:'#c9c6bf',roughness:.22,metalness:1}),vinyl=()=>new THREE.MeshPhysicalMaterial({specularIntensity:.35,color:'#423f3a',roughness:.95,metalness:0,envMapIntensity:.7}),
 plate=new THREE.MeshPhysicalMaterial({specularIntensity:.4,color:'#504d47',roughness:.95,metalness:.05});
const padMat=vinyl(),seatMat=vinyl(),backMat=vinyl();
const add=(g,m,p,parent=scene)=>{const o=new THREE.Mesh(g,m);if(p)o.position.copy(p);o.castShadow=o.receiveShadow=true;parent.add(o);return o};
const box=(w,h,d,r=.08)=>new RoundedBoxGeometry(w,h,d,4,r);
function rod(a,b,r,m,parent=scene){const d=b.clone().sub(a),o=add(new THREE.CylinderGeometry(r,r,d.length(),28),m,a.clone().add(b).multiplyScalar(.5),parent);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o}
