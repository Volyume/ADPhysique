import {body,track,mix,flat,go,twice,ST,T,t2r} from './_k_ballistic.js';
import {V,D,lerp,ss,clamp,out,THREE,scene,add,box,rod,steel,dark,chrome} from '../kit.js';
const Z1=16.2,N=84,K=10,RR=.24,M=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.95}),W=2*Math.PI*1.7,C=8.2;
add(box(1.4,.3,1.4),steel,V(0,.15,Z1));rod(V(0,.2,Z1),V(0,1.3,Z1),.3,steel);
// rope as a tube through N points
const tube=()=>{const g=new THREE.BufferGeometry(),n=N*K;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));const ix=[];for(let i=0;i<N-1;i++)for(let k=0;k<K;k++){const a=i*K+k,b=i*K+(k+1)%K;ix.push(a,b,a+K,b,b+K,a+K)}g.setIndex(ix);const o=add(g,M);o.frustumCulled=false;o.castShadow=o.receiveShadow=true;
 o.set=P=>{const p=g.attributes.position;for(let i=0;i<N;i++){const t=P[Math.min(N-1,i+1)].clone().sub(P[Math.max(0,i-1)]).normalize(),x=V(0,1,0).cross(t).normalize(),y=t.clone().cross(x);for(let k=0;k<K;k++){const a=2*Math.PI*k/K,c=Math.cos(a)*RR,s=Math.sin(a)*RR;p.setXYZ(i*K+k,P[i].x+x.x*c+y.x*s,P[i].y+x.y*c+y.y*s,P[i].z+x.z*c+y.z*s)}}p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()};return o};
const R=[tube(),tube()],ends=[1,-1].map(()=>add(new THREE.SphereGeometry(RR*1.05,18,12),dark));
// hand wave of one side at loop time t, and the same wave later down the rope
const amp=t=>ss(.05,.7,t)*(1-ss(3.75,4.35,t)),wave=(t,s)=>amp(t)*Math.sin(W*(t-.05)+(s>0?0:Math.PI));
const Q={sh:21,th:44,pt:24};
go({phase:t=>t2r(Math.min(T,t)),follow:0,primary:'front_delts',secondary:['side_delts','abs'],cam:[31,9,-4],cam2:[-23,9,25],setup:{cam:[25,7,24]},times:[0,.8,1,1.2,1.4,1.7,2.4],fault:{red:['lower_back','upper_back'],cam:[36,6,4],phase:u=>[t2r(Math.min(T,u*T)),ss(.10,.30,u)*(1-ss(.52,.70,u)),1]},rects:[[0,Z1,1.4,1.4]],
 update(t,m={set:1,bad:0}){const q=1-m.set,b=m.bad;let p=flat({...Q,sp:0,nk:-7,hd:-6});p=mix(p,flat({sh:14,th:44,pt:52,sp:34,nk:4,hd:0}),b);p=mix(p,flat({...ST,pt:6,sp:8,nk:3,hd:2}),q);p.hy=(p.hy||0)+.05*Math.sin(2*W*t)*amp(t);p.tw=3.5*wave(t,1);
  const Hs=[];body({...p,'L.ce':3+3*wave(t,1),'R.ce':3+3*wave(t,-1),'L.cp':6,'R.cp':6},{x:2.15,yaw:16,arm:(S,s)=>{const w=wave(t,s),a=(52+27*w-8*q-6*b)*D,e=5.0-.35*Math.abs(w)-.1*q,x=1.55+.25*q,G=V(x*s,S.y-e*Math.cos(a),S.z+e*Math.sin(a));return {G,k:V(-.12*s,.12-.35*w,1),pole:V(.75*s,-.8,-.7)}}});
  [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],G=o.G,k=o.k,A=V(.3*s,.75,Z1),P=[],y0=G.y,len=A.z-G.z;P.push(G.clone().addScaledVector(k,-.75),G.clone().addScaledVector(k,-.35),G.clone(),G.clone().addScaledVector(k,.45),G.clone().addScaledVector(k,.8));const S0=P[4],n=N-5;
   const hy=lerp(9.4,10.6,q);for(let v=1;v<=n;v++){const u=v/n,d=u*(A.z-S0.z),f=1-u,z=S0.z+d,base=.26+(hy-.26)*Math.pow(f,2.6),am=2.3*Math.pow(f,.55)*ss(0,.12,1-u);let y=base+am*wave(t-d/C,s)*(1-ss(4.25,4.65,t))*ss(0,.12,u);
     const near=1-ss(0,.26,u);y=lerp(y,S0.y+k.y/Math.max(.5,k.z)*d*.7-1.1*u*u*18,near);{const f0=RR+.02,q_=(y-f0)/.45;y=f0+.45*(q_>6?q_:Math.log(1+Math.exp(q_)))-(q_>6?0:.0)}if(u>.93)y=lerp(y,A.y,ss(.93,1,u));P.push(V(lerp(S0.x,A.x,u),y,z))}
   R[i].set(P);ends[i].position.copy(P[0])})}});
