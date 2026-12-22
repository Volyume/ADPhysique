import {start,pose,V,lerp,rot,tower,pulley,link,box,add,rod,steel,chrome,dark,out,THREE,scene} from './_b_pull.js';
const ZT=11.4,PY=15.6,PZ=10.2,tw=tower({z:ZT,h:18.5,travel:4.6});pulley(V(0,PY,PZ));add(box(1.2,1.3,.5),steel,V(0,PY,ZT-.65));for(const s of [1,-1])add(box(.12,.8,1.2),steel,V(.28*s,PY,PZ+.3));
add(box(4.4,.5,3.0),steel,V(0,.26,ZT-.6));
const rope=[0,1].map(()=>[link(.15,dark),link(.13,dark),add(new THREE.SphereGeometry(.27,18,14),dark)]),eye=add(new THREE.SphereGeometry(.17,16,12),chrome),cab=link(.06,dark);
start({primary:'rear_delts',secondary:['back','traps'],cam:[-24,11,-26],cam2:[25,8,-24],setup:{cam:[-33,6,-8]},fault:{red:['elbows','shoulders']},rects:[[0,ZT-.6,5.3,3]],update(r,m){const b=m.bad,q=1-m.set;
 const L=2.8;let e=0,cy=0;
 pose({pelvis:V(0,8.5-.05*q,.5*q),pitch:-3+5*q,neck:2,clav:{e:lerp(1,1,r),p:lerp(9,-12,r)},
  arm:(S,s)=>{const x=lerp(.62,2.75,r**.9);return {G:V(x*s*(1-.42*b),lerp(15.0,15.75,r)-3.3*b-1.7*q,lerp(5.75,1.35,r)-1.9*q+.75*b),f:r<.001?undefined:undefined,k:V(lerp(.1,.55,r)*s,lerp(1,.35,r),lerp(-.25,-.8,r)),pole:V(s*(1-.75*b),lerp(-.75,-.12,r)-.9*b,lerp(-.2,-.35,r)-.3*b)}},
  leg:(H,s)=>({A:V(1.35*s,.71,s>0?1.1:-1.0),pole:V(.12*s,0,1)})});
 const P=V(0,PY,PZ-.3);const pk=['L','R'].map(k=>out[k].G.clone().addScaledVector(out[k].k,-.5));cy=pk[0].y;
 const dx=pk[0].x;e=pk[0].z+Math.sqrt(L*L-dx*dx);const C=V(0,lerp(cy,PY,.25),e);eye.position.copy(C);
 ['L','R'].forEach((k,i)=>{const o=out[k],b=o.G.clone().addScaledVector(o.k,.62);rope[i][0].set(pk[i],b);rope[i][1].set(pk[i],C);rope[i][2].position.copy(b)});cab.set(C,P);tw.set(r)}});
