import {start,pose,V,D,lerp,ss,clamp,rot,add,box,rod,steel,dark,chrome,plate,link,out,THREE,scene,hipAt,kp} from './_wG.js';
import {bx,strapM,footShadows} from './_wC.js';
import {movingShadow} from './_va.js';
// r 0..1: feet planted, the sled slides to the lifter. r 1..2: he steps back until the strap is tight again; the camera goes with him, so the floor lines and the sled move away. 2 = 0
const sl=new THREE.Group();scene.add(sl);const B=(w,h,d,m,x,y,z)=>add(box(w,h,d,.08),m,V(x,y,z),sl);
for(const s of [1,-1]){B(.5,.35,6.4,steel,1.55*s,.2,3);const u=B(.5,.35,1.3,steel,1.55*s,.5,-.55);u.rotation.x=.6;B(.45,4.6,.45,steel,1.55*s,2.6,4.9)}
B(3.4,.3,.6,steel,0,.52,.7);B(3.4,.3,3.0,steel,0,.52,3);B(3.4,.3,.5,steel,0,.52,5.4);rod(V(-1.75,4.8,4.9),V(1.75,4.8,4.9),.17,steel,sl);rod(V(0,.6,3),V(0,3.0,3),.25,chrome,sl);
for(let i=0;i<3;i++)for(const [R,w,m] of [[1.85,.42,plate],[1.55,.45,dark],[.6,.47,plate]])add(new THREE.CylinderGeometry(R,R,w,56),m,V(0,.89+i*.47,3),sl);
add(new THREE.TorusGeometry(.26,.08,12,28),chrome,V(0,.72,.25),sl);
const strap=link(.085,strapM),yk=[1,-1].map(()=>link(.07,strapM)),hd=[1,-1].map(()=>link(.17,dark)),sh=movingShadow([[1.55,3,.5,6.4],[-1.55,3,.5,6.4],[0,3,3.6,3.6]]);
const fl=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'),NL=8,LN=[...Array(NL)].map(()=>{const m=new THREE.MeshBasicMaterial({color:'#000',transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(6.6,.16),m);o.rotation.x=-Math.PI/2;o.userData.nofit=1;o.onBeforeRender=()=>{m.opacity=Math.min(.6,fl.material.opacity*1.2)*o.userData.k};scene.add(o);return o});
const YL=2.6,TL=11.4,EY=.78,hx=w=>lerp(.75,2.15,w**1.2);let Z0=0,Z1=0,K0=null;
// hands for arm state w (0 long, 1 at the ribs) and the sled position that keeps the strap tight
const hand=(S,w)=>V(0,S.y-2.75,S.z+5.1).lerp(V(0,S.y-3.35,S.z-1.35),w),sledZ=M=>M.z+Math.sqrt(TL*TL-(M.y-EY)**2);
// feet while stepping back over the ground distance T: v = part of it done
const step=(v,s)=>{const a=s<0?ss(.04,.48,v):ss(.52,.96,v);return {z:v-a,y:.45*Math.sin(Math.PI*a)}};
function body(w,v,walk,q){const T=Z0-Z1,up=Math.sin(Math.PI*v)*(walk?.35:.25),H=hipAt(25,16).add(V(0,-1.05*up+.62*q,-.1*up+.45*q));let M;
 pose({pelvis:H,pitch:lerp(24,19,w)-6*(walk?up*2.5:0)+7*q,spine:18*q,neck:-10+4*q,head:-5,clav:{e:lerp(0,-3,w),p:lerp(9,-13,w)+4*q},arm:(S,s)=>{M=q&&K0?K0.clone():hand(S,w);return {G:V(hx(w)*s,M.y,M.z),k:V(-.12*s,1,lerp(.1,.15,w)),pole:V(lerp(.5,.3,w)*s,-1,lerp(-.3,-1,w))}},
  leg:(h,s)=>{const o=step(v,s);return {A:V(1.55*s,.71+o.y,T*o.z),pole:V(.16*s,.05,1),foot:rot(V(0,1,0),8*s).multiply(rot(V(1,0,0),14*o.y))}}});return M}
K0=body(0,0,false,0);Z0=sledZ(K0);const z1_=sledZ(body(1,0,false,0));Z1=z1_;
start({primary:'back',secondary:['biceps','rear_delts'],cam:[-27,10,-20],cam2:[33,7,-8],setup:{cam:[33,7,-8]},follow:0,phase:t=>{t-=.1;return t<=0||t>=4.55?0:t<1.4?ss(0,1.4,t):t<1.75?1:1+ss(1.75,4.55,t)},samples:[0,.5,1,1.33,1.66],views:[0,1,1.5],
 fault:{red:['quads','knees'],cam:[33,6,2],phase:u=>u<.45?[ss(0,.45,u),ss(.03,.16,u)*(1-ss(.38,.45,u)),1]:u<.50?[0,0,0]:u<.68?[ss(.50,.68,u),0,0]:u<.72?[1,0,0]:u<.985?[1+ss(.72,.985,u),0,0]:[0,0,0]},rects:[],update(r,m){const walk=m.f>0,q=1-m.set,w=walk?0:r<=1?r:2-r,T=Z0-Z1;let v=walk?r:0,M=body(w,v,walk,q);
  if(!walk&&r>1)for(let i=0;i<3;i++){v=clamp((sledZ(M)-Z1)/T);M=body(w,v,walk,q)}
  const E=walk?Z0:q?Z0:sledZ(M),g=walk?v*T:r>1?E-Z1:0;sl.position.z=E;sh.position.z=E;
  LN.forEach((o,i)=>{const n=NL*T,z=((i*T+g)%n+n)%n-14;o.position.set(0,.008,z);o.userData.k=ss(-14,-8,z)*(1-ss(15,21,z))});
  const J=M.clone().add(V(0,EY,E).sub(M).normalize().multiplyScalar(YL));strap.set(J,V(0,EY,E));['L','R'].forEach((k,i)=>{const o=out[k];hd[i].set(o.G.clone().addScaledVector(o.k,-.6),o.G.clone().addScaledVector(o.k,.6));yk[i].set(o.G,J)});footShadows();fl.visible=false}});
