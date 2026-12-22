import {start,V,D,lerp,rot,rod,add,steel,dark,chrome,plate,vinyl,DIM,THREE,scene} from '../kit.js';
import {pose} from './_e_arms.js';
const R=1.0,w=new THREE.Group();scene.add(w);const disc=(r,l,m,x=0)=>{const o=add(new THREE.CylinderGeometry(r,r,l,48),m,V(x,0,0),w);o.rotation.z=Math.PI/2};disc(R,.5,dark);disc(R*.72,.56,plate);disc(.24,.72,steel);for(let i=0;i<5;i++){const a=i*72*D;for(const x of [.29,-.29])add(new THREE.SphereGeometry(.1,12,10),dark,V(x,.48*Math.cos(a),.48*Math.sin(a)),w)}rod(V(-1.85,0,0),V(1.85,0,0),.1,chrome,w);for(const s of [1,-1])rod(V(.6*s,0,0),V(1.85*s,0,0),.18,vinyl(),w);
const K=V(0,.62,-2.2);
start({primary:'abs',secondary:[],first:'lower',cam:[26,.4,21],rects:[[0,-2.8,3.2,4.4]],update(r){const a=lerp(-4,60,r)*D,H=V(0,K.y+DIM.LT*Math.cos(a),K.z+DIM.LT*Math.sin(a)),L=DIM.LUP+DIM.LF+DIM.GR-.1;let gz=0;
 const P={pelvis:H,pitch:lerp(44,79,r),spine:lerp(34,6,r),neck:lerp(-14,-8,r),head:lerp(-6,-6,r),clav:{e:lerp(0,12,r),p:lerp(10,4,r)},arm:(S,s)=>{gz=S.z+Math.sqrt(Math.max(.2,L*L-(S.y-R)**2-(S.x*s-1.2)**2));return {G:V(1.2*s,R,gz),k:V(-s,0,0),pole:V(.6*s,lerp(-.1,-.6,r),lerp(-1,-.3,r))}},
  leg:(h,s)=>({A:V(1.05*s,.66,K.z-DIM.LS+.02),pole:V(0,-1,.35),foot:rot(V(1,0,0),163)})};pose(P);
 w.position.set(0,R,gz);w.quaternion.copy(rot(V(1,0,0),gz/R/D))}});
