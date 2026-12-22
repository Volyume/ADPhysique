import {start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,plate,vinyl,out,THREE,scene,along,link} from '../kit.js';
const c=Math.SQRT1_2,d=V(0,c,c),n=V(0,c,-c),Hy=3.35;                       // d: sled travel, n: up along the footplate
const sled=new THREE.Group();scene.add(sled);const at=(x,a,b)=>V(x,0,0).addScaledVector(d,a).addScaledVector(n,b);
const q=rot(V(1,0,0),45);const S=(w,h,t,x,a,b,m,rr)=>{const o=add(box(w,h,t,rr),m,at(x,a,b),sled);o.quaternion.copy(rot(V(1,0,0),-45));return o};
S(6.4,5.6,.35,0,.2,.6,steel,.1);for(let i=0;i<7;i++)S(5.8,.12,.42,0,.19,-1.6+i*.72,dark,.04);
for(const s of [1,-1]){S(.5,1.0,3.4,2.95*s,1.9,-2.6,steel);rod(at(2.4*s,3.1,.4),at(4.7*s,3.1,.4),.2,chrome,sled);S(.45,4.0,.45,2.6*s,3.1,-1.0,steel);S(.45,.45,3.2,2.6*s,1.6,2.2,steel);
 for(let i=0;i<2;i++){const o=add(new THREE.CylinderGeometry(1.8,1.8,.4,56),plate,at((3.35+i*.46)*s,3.1,.4),sled);o.rotation.z=Math.PI/2;const p=add(new THREE.CylinderGeometry(1.5,1.5,.44,56),dark,at((3.35+i*.46)*s,3.1,.4),sled);p.rotation.z=Math.PI/2}}
// rails and frame
const rail=(a)=>V(0,Hy,.2).addScaledVector(d,a).addScaledVector(n,-3.0);
for(const s of [1,-1]){const a=rail(1.1),b=rail(13.2);a.x=b.x=2.95*s;rod(a,b,.2,chrome);const f=b.clone();f.y=.3;rod(b,f,.28,steel);rod(V(2.95*s,.3,-3.4),V(2.95*s,.3,b.z),.28,steel);const lo=a.clone();lo.y=.3;rod(a,lo,.24,steel)}
{const b=rail(13.2);rod(V(-2.95,b.y,b.z),V(2.95,b.y,b.z),.24,steel);rod(V(-2.95,.3,b.z),V(2.95,.3,b.z),.28,steel);rod(V(-2.95,.3,-3.4),V(2.95,.3,-3.4),.28,steel)}
const REC=-52,back=add(box(3.1,7.6,.6,.26),vinyl(),null),bd=V(0,1,0).applyQuaternion(rot(V(1,0,0),REC)),bn=V(0,0,1).applyQuaternion(rot(V(1,0,0),REC));
back.quaternion.copy(rot(V(1,0,0),REC));back.position.copy(V(0,Hy,0)).addScaledVector(bd,3.6).addScaledVector(bn,-1.46);
const seat=add(box(3.1,2.6,.6,.24),vinyl(),V(0,2.05,.35));seat.quaternion.copy(rot(V(1,0,0),-72));
rod(V(0,.3,-3.4),V(0,Hy,0).addScaledVector(bd,5.2).addScaledVector(bn,-1.8),.28,steel);rod(V(0,.3,.2),V(0,1.75,.3),.35,steel);rod(V(0,.3,-3.4),V(0,.3,2),.3,steel);
const grips=[1,-1].map(()=>link(.17,dark)),arms=[1,-1].map(s=>rod(V(1.2*s,1.95,-.1),V(2.75*s,2.3,-.35),.15,steel));
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[34,13,9],cam2:[-30,17,14],setup:{cam:[34,13,9]},fault:{red:['lower_back','hips']},rects:[[2.95,3.2,.5,13.5],[-2.95,3.2,.5,13.5],[0,-.8,.6,5.5]],update(r,m){const b=m.bad,q=1-m.set;
 const trav=lerp(7.45,4.15,r)-.95*b*r,H0=V(0,Hy,0).addScaledVector(d,.35*b).addScaledVector(n,.25*b),off=-.25,foot=rot(V(1,0,0),-135);let A;
 pose({pelvis:H0,pitch:REC-20*b+27*q,spine:34*b+8*q,neck:16-8*q,head:8,clav:{e:-2},arm:(S,s)=>({G:V(2.75*s,2.55,-1.0),f:V(0,-1,.25),k:V(0,.25,1),pole:V(.8*s,-.2,-1)}),
  leg:(H,s)=>{A=V(1.75*s,Hy,0).addScaledVector(d,trav).addScaledVector(n,off);return {A,pole:V(.32*s,1,-.7),foot:foot.clone().multiply(rot(V(0,1,0),s*7))}}});
 ['L','R'].forEach((k,i)=>{const o=out[k];grips[i].set(o.G.clone().addScaledVector(o.k,-.75),o.G.clone().addScaledVector(o.k,.75));});
 sled.position.copy(V(0,Hy,0).addScaledVector(d,trav+.71+.16).addScaledVector(n,off+.55))}});
