// neck work of group wM: the kit's neck only nods, so the sideways tilt and the turn are laid on after the pose
import {V,Q,D,lerp,ss,rot,out,link,box,add,rod,steel,dark,chrome,vinyl,THREE,scene,B,bi,start as st0} from './_wM.js';
import {pose as poseA} from './_e_arms.js';
export const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
const sub=n=>{const r=bi[n],o=[];B.forEach((b,i)=>{for(let q=i;q>=0;q=B[q].parent)if(q===r){o.push(i);break}});return o};
const NK=sub('neck01'),HD=sub('head');
// N = {nod, tilt (+ towards the figure's left), turn (+ towards the left)} in degrees, shared by neck and head
const half=(a,b,c)=>rot(Y,b/2).multiply(rot(Z,-a/2)).multiply(rot(X,c/2));
export function headN({nod=0,tilt=0,turn=0}){const c=B[bi.spine01],n=B[bi.neck01],h=B[bi.head],q=half(tilt,turn,nod),R1=c.R.clone().multiply(q),p1=n.h.clone().sub(c.h).applyQuaternion(c.R).add(c.p),p2=h.h.clone().sub(n.h).applyQuaternion(R1).add(p1),R2=R1.clone().multiply(q);
 return {R:R2,p:(x,y,z)=>V(x,y,z).sub(h.h).applyQuaternion(R2).add(p2),d:(x,y,z)=>V(x,y,z).applyQuaternion(R2)}}
export function poseN(P,N){poseA({thumb:{L:0,R:0},...P,neck:0,head:0});const q=half(N.tilt||0,N.turn||0,N.nod||0);for(const [n,L] of [['neck01',NK],['head',HD]]){const b=B[bi[n]],w=b.R.clone().multiply(q).multiply(b.R.clone().invert()),c=b.p.clone();for(const i of L){const o=B[i];o.p.sub(c).applyQuaternion(w).add(c);o.R.premultiply(w)}}return headN(N)}
// hand from a world finger direction and palm normal
export const flat=(G,f,pm,s,pole,curl=.15,o={})=>{f=f.clone().normalize();pm=pm.clone().addScaledVector(f,-pm.dot(f)).normalize();return {G,f,k:pm.clone().cross(f).multiplyScalar(s).normalize(),pole,curl,...o}};
// ---- lying on the right side on a bench, head over the end towards -x. top = pad height
export const TOP=4.6,SIDE={pelvis:V(0,TOP+1.72,0),roll:82,side:0};
export function sideBench(){const g=new THREE.Group(),w=3.1,z0=6.4,z1=-5.7,y=TOP;scene.add(g);add(box(z0-z1,.55,w,.24),vinyl(),V((z0+z1)/2,y-.275,0),g);add(box(z0-z1-1.4,.4,.7),steel,V((z0+z1)/2,y-.75,0),g);for(const x of [z0-1.4,z1+1.8]){add(box(.6,y-1.1,.6),steel,V(x,(y-1.1)/2+.3,0),g);add(box(.7,.42,3.6),steel,V(x,.24,0),g)}return [[z0-1.4,0,.7,3.6],[z1+1.8,0,.7,3.6]]}
export const sideLegs=(H,s)=>{const h=30*D,k=62*D,dx=Math.cos(h),dz=Math.sin(h),K=V(H.x+3.52*dx,TOP+(s>0?2.45:.92),H.z+3.52*dz),A=V(K.x+4.4*Math.cos(k-h),TOP+(s>0?1.72:.62),K.z-4.4*Math.sin(k-h));return {A,pole:V(-.15,s>0?.1:0,1),foot:rot(Y,k/D-h/D).multiply(rot(Z,-90)).multiply(rot(X,18))}};
// lower arm folded across the chest, upper hand resting on the hip. up: hand on its way
export const sideArms=(q=0,up=0)=>(S,s)=>{if(s<0)return flat(V(S.x+1.0,TOP+2.5,1.5),V(.15,1,-.05),V(0,.1,-1),s,V(.6,-.45,1),.15,{gp:.1});
 const l=out.legL,t=V(1,-.12,.05).normalize(),h=l?l.H.clone().add(V(.35-1.1*up,1.02+.12*up,.25)):S.clone().add(V(5.6,-.4,0));return flat(h,t,V(0,-1,-.1),s,V(-.2,1,-.35),.2,{gp:.12})};
// ---- strap harness: band round the head, strap over the top, a ring strap each side meeting at J
export function harness(){const m=new THREE.MeshStandardMaterial({color:'#3a3732',roughness:.9}),g=new THREE.Group();scene.add(g);const ell=(a,b,n=48,A0=0,A1=2*Math.PI)=>Array.from({length:n+1},(_,i)=>{const t=lerp(A0,A1,i/n);return [a*Math.cos(t),b*Math.sin(t)]});
 // flat strap along a list of points with outward normals
 const strap=(P,Nn,W,w=.42,t=.07)=>{const v=[],id=[];P.forEach((p,i)=>{for(const [a,b] of [[-1,0],[1,0],[1,1],[-1,1]]){const q=p.clone().addScaledVector(W[i],a*w/2).addScaledVector(Nn[i],b*t);v.push(q.x,q.y,q.z)}if(i){const o=(i-1)*4,n=i*4;for(let k=0;k<4;k++){const l=(k+1)%4;id.push(o+k,n+k,o+l,o+l,n+k,n+l)}}});const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(v,3));G.setIndex(id);G.computeVertexNormals();const o=add(G,m.clone(),null,g);o.material.side=THREE.DoubleSide;return o};
 {const E=ell(.80,1.05),P=E.map(([a,b])=>V(a,8.68+.10*b,.57+b)),N=E.map(([a,b])=>V(a/.64,0,b/1.1).normalize());strap(P,N,P.map(()=>Y))}
 {const E=ell(.82,.78,28,0,Math.PI),P=E.map(([a,b])=>V(a,8.62+b,.55)),N=E.map(([a,b])=>V(a,b,0).normalize());strap(P,N,P.map(()=>Z),.4)}
 const L=[link(.06,m),link(.06,m)],ring=add(new THREE.TorusGeometry(.2,.05,12,30),chrome);
 // h: head frame. J: point where the side straps meet. at: strap anchor on the head [y,z]
 return {set(h,J,at=[8.45,.57]){g.quaternion.copy(h.R);g.position.copy(h.p(0,0,0));[1,-1].forEach((s,i)=>L[i].set(h.p(.86*s,...at),J));ring.position.copy(J)}}}
// chain and plate hanging straight down from J, len to the middle of the plate; ax = axis of the plate
export function hangPlate(len=2.6,R=1.15,ax=X){const g=new THREE.Group();scene.add(g);const n=Math.round((len-.3)/.26);for(let i=0;i<n;i++){const o=add(new THREE.TorusGeometry(.12,.035,8,18),chrome,V(0,-.2-i*.26,0),g);o.scale.y=1.35;o.rotation.y=i%2?0:Math.PI/2}
 const p=new THREE.Group();p.position.y=-len;g.add(p);for(const [r,w,m] of [[R,.3,new THREE.MeshPhysicalMaterial({specularIntensity:.4,color:'#504d47',roughness:.95,metalness:.05})],[R*.84,.35,dark],[R*.36,.39,steel]]){const o=add(new THREE.CylinderGeometry(r,r,w,48),m,null,p);o.quaternion.setFromUnitVectors(Y,ax)}return g}
export const start=o=>st0({primary:'neck',...o});
// hands resting on the thighs of a seated figure
export const lapHand=(x=1.75,t=.66)=>(S,s)=>{const l=out[s>0?'legL':'legR'];if(!l)return {G:V(x*s,6.3,2.2),f:V(0,-.2,1),k:V(-s,0,0),pole:V(s,-.3,-.6),curl:.2};const d=l.K.clone().sub(l.H).normalize(),n=V(0,d.z,-d.y);return {G:l.H.clone().lerp(l.K,t).addScaledVector(n,.94),f:d,k:V(-s,0,0),pole:V(s,-.1,-.6),curl:.2,gp:.1}};
// ---- sitting tall on a flat bench
import {bench} from './_wM.js';
export const seatN=()=>bench({y:4.47,z0:1.3,z1:-2.9,w:3.0});
export const SEAT=V(0,5.3,0),seatLeg=(H,s)=>({A:V(1.7*s,.71,3.4),pole:V(.2*s,1,.7)});
// seated trunk with a slouch in the setup
export const tall=(q,o={})=>({pelvis:SEAT,pitch:(o.pitch||0)+2*q,spine:(o.spine||0)+20*q,clav:o.clav||{e:-1+0*q,p:6*q},leg:seatLeg});
// two arms travel together from the lap to the head
export const toHead=(q,a)=>(S,s)=>{const T=a(S,s);if(!(q>0))return T;const u=1-ss(0,.92,q),L=lapHand()(S,s),w=Math.sin(Math.PI*u),n=(x,y)=>x.clone().normalize().lerp(y.clone().normalize(),u).normalize();return {G:L.G.clone().lerp(T.G,u).add(V(.9*s*w,.2*w,1.0*w)),f:n(L.f,T.f),k:n(L.k,T.k),pole:n(L.pole,T.pole),curl:.2,gp:T.gp??.2}};
