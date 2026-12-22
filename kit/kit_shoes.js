const shoes=[1,-1].map(()=>null);{const p=await bin('shoe.pos',Float32Array),ix=await bin('shoe.idx',Uint32Array);for(const k of [0,1]){const s=k?-1:1,g=new THREE.BufferGeometry(),q=p.slice(),h=B[bi[k?'foot.R':'foot.L']].h,col=new Float32Array(q.length);
 for(let i=0;i<q.length;i+=3){const sole=q[i+1]<-7.93;col.set(sole?[.035,.035,.032]:[.035,.035,.032],i);q[i]=q[i]*s-h.x;q[i+1]-=h.y;q[i+2]-=h.z}
 const id=ix.slice();if(k)for(let i=0;i<id.length;i+=3){const t=id[i];id[i]=id[i+1];id[i+1]=t}
 g.setAttribute('position',new THREE.BufferAttribute(q,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(new THREE.BufferAttribute(id,1));g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75}));m.castShadow=m.receiveShadow=true;scene.add(m);shoes[k]=m}}
const placeShoes=()=>shoes.forEach((m,k)=>{const b=B[bi[k?'foot.R':'foot.L']];m.position.copy(b.p);m.quaternion.copy(b.R)});
