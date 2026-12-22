import {layBent,headRest2,chain,ss,start,pose,V,lerp,layY,tk,headRest,crease,flatHand,bodyShadow,dumbbell,link,add,THREE,X} from './_f_glutes_core_neck.js';
const m0=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85}),db=[1,-1].map(s=>{const d=dumbbell({r:.95,w:.95,h:1.5});d.quaternion.setFromUnitVectors(X,V(0,0,1));return d});
const seg=Array.from({length:8},()=>link(.15,m0)),dot=Array.from({length:9},()=>add(new THREE.SphereGeometry(.15,14,10),m0)),AX=4.6;
start({primary:'glutes',secondary:['hamstrings'],cam:[28,9,17],cam2:[-29,10,15],setup:{cam:[28,9,17]},fault:{red:['lower_back'],cam:[31,7,-6]},rects:[...bodyShadow,[AX,.5,1.6,3.4],[-AX,.5,1.6,3.4]],update(r,m){const b=m.bad,sq=1-m.set,st=s=>{const u=Math.min(1,Math.max(0,s>0?sq*2-1:sq*2));return V(0,.6*Math.sin(Math.PI*u),2.6*ss(0,1,u))};
 let p=-90-lerp(0,24,r),sp=0;const H=V(0,layY(p),0);H.z=-tk(5.4,-1,p).z+tk(5.4,-1,-90).z;if(b){const zu=H.z+chain(p,0)(5.46,-.8).z;p+=17*b;sp=-30*b;H.copy(layBent(p,sp,0,zu))}const A=V(1.35,.71,3.35).add(st(1).add(st(-1)).multiplyScalar(.5)),pole=V(.12,1,.25),G=crease(H,p,A,pole,1.0,.3),N=b?headRest2(H,p,sp):headRest(H,p),n=tk(0,1,p),z0=.45;
 pose({pelvis:H,pitch:p,spine:sp,...N,arm:(S,s)=>flatHand(S,s,.7,3.9),leg:(h,s)=>({A:V(1.35*s,.71,3.35).add(st(s)),pole:V(.12*s,1,.25)})});
 const P=[[AX,.16,z0,1]],q=(x,d)=>{const v=G.clone().addScaledVector(n,-d);return [x,v.y,v.z]};
 const pts=[V(-AX,.16,z0),V(...q(-1.95,.95)),V(...q(-1.7,.38)),V(...q(-1.05,.06)),V(...q(0,.06)),V(...q(1.05,.06)),V(...q(1.7,.38)),V(...q(1.95,.95)),V(AX,.16,z0)];
 pts.forEach((v,i)=>{dot[i].position.copy(v);if(i<8)seg[i].set(v,pts[i+1])});db.forEach((d,i)=>d.position.set((i?-1:1)*AX,.98,z0))}});
