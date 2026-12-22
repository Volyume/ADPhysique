import {start,pose,V,lerp,ss,clamp,cruise,link,THREE,scene,add,box} from './_wK2.js';
import {footShadows,toe} from './_wC.js';
// one quick step into every square; the ladder runs past underneath while the camera stays beside the athlete
const GAP=3.7,CY=2*GAP,N=6,DU=.36,a=CY*DU/2,run=cruise(.1,4.6,.12),Z0=-11,Z1=15,W=2.35,mk=()=>new THREE.MeshStandardMaterial({color:'#8a857a',roughness:.9,transparent:true}),rm=mk();
for(const s of [1,-1]){const o=add(box(.22,.05,Z1-Z0,.02),rm,V(W*s,.03,(Z0+Z1)/2));o.userData.nofit=1}
const n=Math.floor((Z1-Z0)/GAP),RG=[...Array(n)].map(()=>{const o=add(box(2*W+.1,.07,.34,.02),mk(),V(0,.045,0));o.userData.nofit=1;return o});
start({primary:'calves',secondary:['quads'],follow:0,phase:run,samples:[0,.03,.06,.09,.12],views:[0,.05,.11],cam:[29,7,17],cam2:[-25,8,24],setup:{cam:[29,7,17]},fault:{red:['neck','upper_back'],cam:[33,5,9],phase:u=>[u>=.985?0:u,ss(.06,.18,u)*(1-ss(.5,.62,u)),1]},rects:[],update(r,m){const f=(r%1)*N,b=m.bad,q=1-m.set,D0=f*CY,w=ss(0,.55,f)*(1-ss(N-.55,N,f));
 // foot path: planted feet travel back with the ladder, landing always between two rungs
 const F=s=>{const c=(((f+(s>0?.5:0)+.18)%1)+1)%1;let z,l=0,h=11;if(c<DU)z=lerp(a,-a,c/DU);else{const v=(c-DU)/(1-DU);z=lerp(-a,a,v*v*(3-2*v)*.6+v*.4);l=Math.sin(Math.PI*v)**.9;h=lerp(20,6,v)+10*l}return toe(V(lerp(1.15,.85,w)*s,.71+1.5*l*w,lerp(0,z,w)),s,h*w,5*s)};
 const L=F(1),R=F(-1),bob=.10*Math.cos(4*Math.PI*(f+.18+.32));RG.forEach((o,i)=>{const T=n*GAP,X=(.55+.18*CY+GAP/2+i*GAP-D0),z=(((X-Z0)%T)+T)%T+Z0;o.position.z=z;const k=ss(Z0,Z0+2.5,z)*(1-ss(Z1-2.5,Z1,z));o.material.opacity=k;o.visible=k>.02});
 const cr=lerp(.62,.05,q),y=lerp(8.5,7.72+bob,w)-.35*(1-w)*(1-q);
 pose({pelvis:V(.10*Math.sin(2*Math.PI*f)*w,y,lerp(-.25,-.15,w)),pitch:lerp(8-6*q,11,w)+5*b,twist:7*Math.sin(2*Math.PI*(f+.18))*w,spine:lerp(7*q,3,w)+20*b,neck:-5+30*b+5*q,head:-4+24*b+3*q,clav:{e:0,p:3},arm:(S,s)=>{const sw=w*-s*Math.sin(2*Math.PI*(f+.18))*1.5;return {G:V(S.x+lerp(.35,.25,w)*s,S.y-lerp(lerp(3.7,5.6,q),3.4-.25*Math.max(0,sw),w),S.z+lerp(lerp(2.3,.6,q),1.9,w)+sw),k:V(-.25*s,.75-.5*q,.6),pole:V(.45*s,-.35,-1),curl:.45}},leg:(h,s)=>({...(s>0?L:R),pole:V(.10*s,.1,1)})});footShadows()}});
