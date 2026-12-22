import {hold,plateDisc,chestF,rot,V,THREE} from './_wD2.js';
const g=plateDisc(1.75,.38),mt=new THREE.MeshStandardMaterial({color:'#2b2822',roughness:1,envMapIntensity:.35});g.children.forEach((o,i)=>{if(i===1)o.material=mt});
hold({cam:[26,7,20],cam2:[-29,9,13],setup:{cam:[26,7,20]},after(){const c=chestF();g.position.copy(c.p(0,4.25,-1.16));g.quaternion.copy(c.R).multiply(rot(V(1,0,0),-2))}});
