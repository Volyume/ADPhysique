import {start,pose,V,D,lerp,link,dark,out,add,THREE} from './_b_pull.js';
const BM=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
const bnd=[0,1].map(()=>[link(.15,BM),link(.13,BM),add(new THREE.SphereGeometry(.15,14,10),BM)]),j=add(new THREE.SphereGeometry(.13,14,10),BM);
start({primary:'rear_delts',secondary:['back'],cam:[-19,15,-27],cam2:[24,8,-24],setup:{cam:[-24,6,28]},fault:{red:['elbows']},update(r,m){const b=m.bad,q=1-m.set;
 const a=lerp(1,79,r)*D;
 pose({pelvis:V(0,8.55,0),clav:{e:0,p:lerp(8,-13,r)},
  arm:(S,s)=>{const e=68*q*D,G=V(S.x+s*5.97*Math.sin(a),S.y-.1-5.85*Math.sin(e),S.z+5.97*Math.cos(a)*(q?Math.cos(e):1));if(b)G.lerp(V(4.3*s,S.y-.7,S.z+2.6),b);return {G,k:V(-s*Math.cos(a),0,Math.sin(a)*(1-.75*b)),pole:V(s*Math.cos(a)+.7*s*b,-.7,-Math.sin(a))}},
  leg:(H,s)=>({A:V(1.45*s,.71,0),pole:V(.1*s,0,1)})});
 const e=['L','R'].map(k=>out[k].G.clone().addScaledVector(out[k].k,.5)),M=V(0,e[0].y,Math.max(e[0].z,1.42));j.position.copy(M);
 ['L','R'].forEach((k,i)=>{bnd[i][0].set(out[k].G.clone().addScaledVector(out[k].k,-.6),e[i]);bnd[i][1].set(e[i],M);bnd[i][2].position.copy(e[i])})}});
