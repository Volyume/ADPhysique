import {start,pose,V,lerp,rot,add,box,THREE,DIM,hang,relaxed,Y} from './_i_legs.js';
const mat=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.95}),zw=-1.12,w=add(box(7.6,14.4,.5,.06),mat,V(0,7.2,zw-.25));w.castShadow=false;
start({primary:'quads',secondary:[],cam:[29,5,19],rects:[[0,zw-.2,7.6,.6]],update(r){
 pose({pelvis:V(0,5.2+.02*r,0),pitch:0,neck:lerp(1,0,r),head:2,clav:{e:lerp(-2,.5,r)},arm:(S,s)=>relaxed(S,s,13),leg:(h,s)=>({A:V(1.35*s,.71,3.52),pole:V(.1*s,1,1),foot:rot(Y,6*s)})})}});
