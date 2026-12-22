import {slouch,start,pose,V,D,lerp,rot,DIM,add,plate,dark,THREE,scene,out} from './_c_squat_hinge.js';
// copy describes both hands on one upright plate raised in front to shoulder height
const R=1.9,pl=new THREE.Group();scene.add(pl);
{const prof=[[.27,-.2],[.62,-.2],[.66,-.13],[R-.34,-.13],[R-.28,-.2],[R-.04,-.2],[R,-.16],[R,.16],[R-.04,.2],[R-.28,.2],[R-.34,.13],[.66,.13],[.62,.2],[.27,.2],[.27,-.2]].map(p=>new THREE.Vector2(...p));
 const o=add(new THREE.LatheGeometry(prof,72),plate,null,pl);o.rotation.x=Math.PI/2;o.material=plate.clone();o.material.side=THREE.DoubleSide}
start({primary:'side_delts',secondary:[],cam:[22,5,31],cam2:[-26,5,28],setup:{cam:[-22,5,31]},fault:{red:['wrists','forearms'],cam:[31,6,19]},update(r,m){const b=m.bad,q=1-m.set,sl=slouch(q);const a=lerp(17,88,r)*D;let c;
 pose({pelvis:V(0,8.55,lerp(0,-.12,r)),pitch:lerp(0,-2,r)+sl.pitch,spine:sl.spine,neck:sl.neck,head:sl.head,clav:{e:lerp(-3,2,r),p:4+sl.p},
  arm:(S,s)=>{const L=5.72;c=V(0,S.y-L*Math.cos(a),S.z+L*Math.sin(a));return {G:V((R+lerp(.1,-.06,r))*s,c.y,c.z),k:V(0,Math.sin(a-.3*b),Math.cos(a-.3*b)),pole:V(.9*s,-.5,-.6),curl:.1+.68*r*Math.sqrt(r)}},
  leg:(H,s)=>({A:V(1.35*s,.71,0),pole:V(.1*s,0,1)})});
 pl.position.copy(c);pl.quaternion.copy(rot(V(1,0,0),lerp(6,-10,r)+78*b))}});
