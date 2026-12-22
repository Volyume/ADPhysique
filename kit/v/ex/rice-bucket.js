import {start,V,Q,D,lerp,ss,clamp,rot,add,dark,plate,steel,box,THREE,scene,out,sit2,wbench,freeThigh,vSit,redSide,pose,DIM,keepAmber} from './_wL.js';
keepAmber({12:'1.'},1);redSide(1);
const bn=wbench(),BX=1.0,BZ=5.3,BASE=1.6,H=3.7,R0=1.55,R1=1.95,FY=BASE+H-.65;
// bucket of rice on a low block between the feet
add(box(3.3,BASE,3.3,.1),dark,V(BX,BASE/2,BZ));{const pr=[[0,.05],[R0,.05],[R1,H],[R1+.12,H],[R1+.12,H-.18],[R1-.02,H-.2],[R0+.08,0],[0,0]].map(p=>new THREE.Vector2(...p)),m=dark.clone();m.side=THREE.DoubleSide;add(new THREE.LatheGeometry(pr,64),m,V(BX,BASE,BZ))}
const rm=new THREE.MeshStandardMaterial({color:'#b3ab9b',roughness:.9});const rr=lerp(R0,R1,(H-.65)/H)-.04;{const g=new THREE.CircleGeometry(rr,64);g.rotateX(-Math.PI/2);add(g,rm,V(BX,FY,BZ))}
{let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,N=1100,I=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.032,.10,3,6),rm,N),M=new THREE.Matrix4();for(let i=0;i<N;i++){const a=rnd()*6.283,d=Math.sqrt(rnd())*(rr-.05),q=Q().setFromEuler(new THREE.Euler(rnd()*.5+1.3,rnd()*6.28,rnd()*6.28));M.compose(V(BX+d*Math.cos(a),FY+.02+.10*(1-(d/rr)**2)+rnd()*.04,BZ+d*Math.sin(a)),q,V(1,1,1));I.setMatrixAt(i,M)}I.userData.nofit=true;I.receiveShadow=true;scene.add(I)}
// time line: plunge in, turn and open/close the hand twice, come out. value t in seconds
const K=t=>{const p=ss(.15,1.15,t)*(1-ss(3.75,4.6,t)),w=ss(1.0,1.3,t)*(1-ss(3.5,3.8,t)),a=(t-1.15)/2.5*2*Math.PI*2;return {p,g:w*42*Math.sin(a),c:lerp(.12,.12+.75*(.5-.5*Math.cos(a)),w)}};
const f=u=>u<.46?[((u/.46*2)%1)*4.7,ss(0,.05,u)*(1-ss(.41,.46,u)),1]:u>.985?[0,0,0]:[(u-.46)/.525*4.7,0,0];
start({primary:'forearms',secondary:[],follow:0,phase:t=>t>=4.7?0:t,samples:[0,1.2,2.1,3],views:[0,1.8,2.4],cam:[27,13,16],cam2:[-24,13,20],setup:{cam:[27,13,16]},fault:{red:['forearms','wrists'],dim:0,cam:[27,12,16],phase:f},rects:[...bn.rects,[BX,BZ,3.6,3.6]],update(t,m){const x=m.bad,q=1-m.set,k=K(t),p=k.p*(1-.55*x);
 const l=.35*p;sit2({pelvis:V(0,5.2,0),pitch:lerp(44,56,p)-16*q,spine:22-6*q,neck:-8,head:-4,thumb:{R:0,L:0},clav:{L:{e:-6,p:10+8*p},R:{e:-4,p:4}},leg:(H,s)=>({A:V((s>0?3.35:-1.75)*s*s*(s>0?1:1),.71,s>0?3.4:3.45),pole:V(s>0?.75:-.12,1,.6)}),arm:(S,s)=>{if(s<0)return freeThigh(S,s);const a=k.g*D;
  return {G:V(BX+.05,lerp(FY+1.25,FY-.75,p)+1.1*q,BZ-.05-.5*q),f:V(-.10,-1,.12),k:V(-Math.cos(a+.7),0,Math.sin(a+.7)),pole:V(1,.15,-.45),curl:k.c,gp:.12}}})}});
