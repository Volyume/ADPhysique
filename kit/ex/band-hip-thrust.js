import {start,pose,V,lerp,layY,tk,headRest,crease,flatHand,bodyShadow,dumbbell,link,add,THREE,X} from './_f_glutes_core_neck.js';
const m=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85}),db=[1,-1].map(s=>{const d=dumbbell({r:.95,w:.95,h:1.5});d.quaternion.setFromUnitVectors(X,V(0,0,1));return d});
const seg=Array.from({length:8},()=>link(.15,m)),dot=Array.from({length:9},()=>add(new THREE.SphereGeometry(.15,14,10),m)),AX=4.6;
start({primary:'glutes',secondary:['hamstrings'],cam:[28,9,17],rects:[...bodyShadow,[AX,.5,1.6,3.4],[-AX,.5,1.6,3.4]],update(r){
 const p=-90-lerp(0,24,r),H=V(0,layY(p),0);H.z=-tk(5.4,-1,p).z+tk(5.4,-1,-90).z;const A=V(1.35,.71,3.35),pole=V(.12,1,.25),G=crease(H,p,A,pole,1.0,.3),N=headRest(H,p),n=tk(0,1,p),z0=.45;
 pose({pelvis:H,pitch:p,...N,arm:(S,s)=>flatHand(S,s,.7,3.9),leg:(h,s)=>({A:V(1.35*s,.71,3.35),pole:V(.12*s,1,.25)})});
 const P=[[AX,.16,z0,1]],q=(x,d)=>{const v=G.clone().addScaledVector(n,-d);return [x,v.y,v.z]};
 const pts=[V(-AX,.16,z0),V(...q(-1.95,.95)),V(...q(-1.7,.38)),V(...q(-1.05,.06)),V(...q(0,.06)),V(...q(1.05,.06)),V(...q(1.7,.38)),V(...q(1.95,.95)),V(AX,.16,z0)];
 pts.forEach((v,i)=>{dot[i].position.copy(v);if(i<8)seg[i].set(v,pts[i+1])});db.forEach((d,i)=>d.position.set((i?-1:1)*AX,.98,z0))}});
