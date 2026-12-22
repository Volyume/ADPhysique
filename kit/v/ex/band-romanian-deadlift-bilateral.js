import {start,V,hinge,link,rod,dark,THREE,out,add} from './_c_squat_hinge.js';
const m=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.8,metalness:0}),ls=[1,-1].map(()=>[link(.075,m),link(.075,m),link(.12,m)]),Z=[.72,1.02];
for(const z of Z)rod(V(-1.78,.05,z),V(1.78,.05,z),.05,m);
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,5,-19],cam2:[-30,5,-19],setup:{cam:[33,5,-9]},fault:{red:['lower_back','upper_back']},update(r,m){hinge(r,{gx:2.05,x:1.05,clear:.1,m});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],g=o.G;ls[i].slice(0,2).forEach((l,j)=>l.set(V(1.76*s,.05,Z[j]),g.clone().add(V(s*(.40),-.02,(j-.5)*.12))));ls[i][2].set(g.clone().add(V(.46*s,0,0)),g.clone().add(V(-.46*s,0,0)))})}});
