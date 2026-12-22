// video helpers for group vA (presses, flys, push-ups, dips, tricep work). j = how far from ready (1..0), x = how far into the mistake (0..1)
import {V,D,lerp,rot,ss,out,DIM,THREE,scene} from '../kit.js';
import {layY} from './_f_glutes_core_neck.js';
const Xa=V(1,0,0);
export const bd=(pt,x,u,f)=>V(x,u,f).applyQuaternion(rot(Xa,pt));
const nl=(a,b,w)=>a.clone().normalize().lerp(b.clone().normalize(),w).normalize();
// blend an arm target o towards t
export const mix=(o,t,w)=>{if(!(w>0))return o;const r={...o,G:o.G.clone().lerp(t.G,w),k:nl(o.k,t.k||o.k,w),pole:nl(o.pole,t.pole||o.pole,w),curl:lerp(o.curl??1,t.curl??o.curl??1,w)};
 if(o.f&&t.f)r.f=nl(o.f,t.f,w);return r};
// lying back the last part: trunk raised by up deg. dec = pad angle from flat (+ incline)
export const lie=(j,P,pt,{up=42,inc=0,neck=16}={})=>{const w=ss(.3,1,j),a=up*w,l=pt-inc,dy=layY(l+a)-layY(l),n=bd(inc,0,1,0);
 return {pelvis:P.clone().addScaledVector(n,dy),pitch:pt+a,spine:10*w,nk:neck*w,sp:pt+a+10*w}};
// weight held close to the front of the shoulders, in the frame of a trunk pitched pt
export const hold=(S,s,pt,{x=2.3,u=-.5,f=1.95,k=V(-1,0,0),ep=V(.55,-1,-.25)}={})=>{const G=S.clone().add(bd(pt,0,u,f));G.x=s*x;const pole=bd(pt,s*ep.x,ep.y,ep.z);
 const E=S.clone().add(bd(pt,s*.7,-2.2,.7));return {G,k:V(k.x*s,k.y,k.z).applyQuaternion(rot(Xa,k.x?0:pt)),pole,f:G.clone().sub(E).normalize()}};
// weights brought from the chest up to the start position while lying back
export const up=(o,S,s,pt,j,h)=>mix(o,hold(S,s,pt,h),ss(0,.62,j));
// hand travelling from G0 to the handle it holds in o. dv = extra bulge of the path
export const grab=(o,s,j,G0,dv=V(0,0,0),{k,pole,a=0,b=.85,tf=V(0,-.3,1)}={})=>{const w=ss(a,b,j);if(!(j>0))return o;const g=V(G0.x*s,G0.y,G0.z),q=Math.sin(Math.PI*w),r=mix(o,{G:g,k:k?V(k.x*s,k.y,k.z):o.k,pole:pole?V(pole.x*s,pole.y,pole.z):o.pole},w);
 r.G.add(V(dv.x*s*q,dv.y*q,dv.z*q));r.curl=lerp(o.curl??1,.25,Math.min(1,Math.max(0,(j-a)*7)));if(o.f)r.f=nl(o.f,tf,w);return r};
// mistake shown from the very start: weights in place, the fault appears, one faulty rep, corrected at the start position, one clean rep
export const pre=u=>{if(u<.12)return [0,ss(0,.12,u),1];if(u<.29)return [ss(.12,.29,u),1,1];if(u<.36)return [1,1,1];if(u<.50)return [1-ss(.36,.50,u),1,1];if(u<.62)return [0,1-ss(.50,.62,u),1];
 if(u<.77)return [ss(.62,.77,u),0,0];if(u<.81)return [1,0,0];return [1-ss(.81,.98,u),0,0]};
// foot lifted from A1 (w=1) to A0 (w=0)
export const step=(A0,A1,w,h=.7)=>w>0?A0.clone().lerp(A1,w).add(V(0,h*Math.sin(Math.PI*w),0)):A0;
export const DD=D;export {rot,ss};
export const cl=(a,b,v)=>Math.min(1,Math.max(0,(v-a)/(b-a)));
// bar path from the start position G (j=0) over the hook lips and down into the rack [y,z] (j>=.5). hands then leave it (grab with a:.5,b:1)
export const rackPos=(j,G,y,z,lip=.7)=>{if(!(j>0))return G;const u=Math.min(1,j*2),h=y+lip;return V(G.x,u<.7?lerp(G.y,h,ss(0,.7,u)):lerp(h,y,ss(.7,1,u)),lerp(G.z,z,ss(0,.75,u)))};
export const RK={a:.5,b:1};
// fast faulty rep that bounces at the turn-round, then a slow clean one with a pause
export const bounce=u=>{const b=ss(0,.06,u)*(1-ss(.36,.44,u));if(u<.11)return [ss(0,.11,u),b,1];if(u<.17)return [1-.3*Math.sin(Math.PI*(u-.11)/.06),b,1];if(u<.21)return [1-.12*Math.sin(Math.PI*(u-.17)/.04),b,1];if(u<.36)return [1-ss(.21,.36,u),b,1];
 if(u<.46)return [0,b,1];if(u<.66)return [ss(.46,.66,u),0,0];if(u<.76)return [1,0,0];return [1-ss(.76,.97,u),0,0]};
// slumped forward on the seat, sits up and back onto the pad
export const sit=(j,P,p,n=0,k=1)=>({pelvis:V(P.x,P.y,P.z+.4*j*k),pitch:p+9*j*k,spine:16*j*k,neck:n+8*j});
// lower back arched away from the pad
export const arch=(L,x,k=1)=>({...L,pelvis:L.pelvis.clone().add(V(0,0,.75*x*k)),pitch:L.pitch+15*x*k,spine:L.spine-46*x*k,neck:L.neck+14*x*k});
// weights brought from the thighs (G0) up to the start position
export const curlUp=(o,s,j,G0,dz=1.3,{k,pole=V(.5,-.7,-1),dx=.3}={})=>{if(!(j>0))return o;const w=ss(0,.9,j),q=Math.sin(Math.PI*w),r=mix(o,{G:V(G0.x*s,G0.y,G0.z),k:k?V(k.x*s,k.y,k.z):o.k,pole:V(pole.x*s,pole.y,pole.z)},w);r.G.add(V(dx*s*q,0,dz*q));return r};
// two rushed reps, then a slow clean one
export const rush=u=>{const b=ss(0,.05,u)*(1-ss(.42,.48,u));const T=[[0,.11,0,1],[.11,.13,1,1],[.13,.23,1,0],[.23,.25,0,0],[.25,.36,0,1],[.36,.38,1,1],[.38,.48,1,0],[.48,.51,0,0]];for(const [a,c,p,q] of T)if(u<c)return [lerp(p,q,ss(a,c,u)),b,1];
 if(u<.70)return [ss(.51,.70,u),0,0];if(u<.75)return [1,0,0];return [1-ss(.75,.98,u),0,0]};
// weight stack dropped at the end of the rep and bouncing, then a slow controlled return
export const slam=u=>{if(u<.17)return [ss(0,.17,u),0,1];if(u<.20)return [1,0,1];if(u<.27)return [1-((u-.20)/.07)**2,ss(.20,.26,u),1];if(u<.32)return [.07*Math.sin(Math.PI*(u-.27)/.05),1,1];if(u<.35)return [.025*Math.sin(Math.PI*(u-.32)/.03),1,1];if(u<.44)return [0,1,1];
 if(u<.53)return [0,1-ss(.44,.53,u),1];if(u<.69)return [ss(.53,.69,u),0,0];if(u<.74)return [1,0,0];return [1-ss(.74,.985,u),0,0]};
// floor contact shadow (same look as the kit's) that can travel with a piece of equipment
export function movingShadow(rects){const fl=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'),cv=document.createElement('canvas');cv.width=cv.height=1024;const c=cv.getContext('2d'),S=1024/24;
 for(const [bl,a] of [[26,.35],[9,.6]]){c.filter=`blur(${bl}px)`;c.fillStyle=`rgba(0,0,0,${a})`;for(const [X,Z,w,d] of rects){c.beginPath();c.roundRect((X-w/2+12)*S,(Z-d/2+12)*S,w*S,d*S,10);c.fill()}}
 const m=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,map:new THREE.CanvasTexture(cv)}),o=new THREE.Mesh(new THREE.PlaneGeometry(24,24),m);o.rotation.x=-Math.PI/2;o.position.y=.012;o.userData.nofit=1;o.onBeforeRender=()=>{m.opacity=fl.material.opacity};scene.add(o);return o}
// arm lifted from the side onto an upright pad: forearm turns up first, then the upper arm rises
export const raise=(j,S,s,B0,u,f,k)=>{const w=ss(0,.62,j),v=ss(.45,1,j),B=B0.clone().lerp(S,w),u1=u.clone().lerp(V(.28*s,-.9,-.35),w).normalize(),f1=f.clone().lerp(V(-.30*s,-.6,.75),v).normalize();let k1=k.clone().lerp(V(-s,.25,0),v);k1.addScaledVector(f1,-k1.dot(f1)).normalize();const pm=f1.clone().cross(k1).multiplyScalar(s),E=B.addScaledVector(u1,DIM.LUP);
 return {G:E.clone().addScaledVector(f1,DIM.LF+DIM.GR-.03).addScaledVector(pm,DIM.GP),f:f1,k:k1,pole:V(u1.x,u1.y-1.2*(1-w),u1.z-.6*w),curl:lerp(.12,.3,v)}};
const SH=5.4,tl=()=>DIM.LT+DIM.LS-.05;
// push-up body. P,pt = solved straight-body hip and pitch; o = {pelvis,pitch} result with the hips sagged by x (deg up to 17) or knees down on the floor by j
// kneeling: knees on the floor under straight hips, hands already planted
export const kneel=(j,P,pt,toeZ,up=0)=>{const w=j;return {P:P.clone().lerp(V(0,2.62,toeZ+7.35),w),pt:lerp(pt,65,w)}};
export const sagHip=(P,a,x,deg=17)=>{const L=tl(),an=Math.atan2(P.y-a.y,P.z-a.z)-deg*D*x;return V(0,a.y+Math.sin(an)*L,a.z+Math.cos(an)*L)};
// staggered stance taken with one step: front foot swings from beside the back foot; dz = how far the trunk is still behind
export const stance=(j,z0=-1.0,zf=1.7)=>({dz:-1.0*j,dy:.14*Math.sin(Math.PI*j)*0+.12*j,front:V(0,.71,lerp(zf,z0,j)).add(V(0,.75*Math.sin(Math.PI*j),0))});
// right foot lifted from the floor behind the hands up onto the bench (toe point path), decline push-up
export const offBench=(j)=>{const T0=V(-.95,3.72,-8.1),T1=V(-.95,.12,-5.3),w=j,u=Math.sin(Math.PI*w),T=T0.clone().lerp(T1,w).add(V(0,1.2*u,1.0*u)),phi=lerp(78,66,w);const foot=rot(V(0,1,0),-3).multiply(rot(Xa,phi)),v=V(0,-.6,1.55).applyQuaternion(rot(Xa,phi));return {A:T.sub(v),foot}};
// legs folded behind (A, foot pitch ph) let down until the feet stand at F. fl: unfolding 0..1, w: hips lowered 0..1
export const unfold=(fl,w,s,A,ph,H,F)=>{const n={A,pole:V(.12*s,-1,.75),foot:rot(Xa,ph)};if(!(fl>0))return n;const L=DIM.LT+DIM.LS-.06,fy=H.y-F.y,dz=F.z-H.z,down=V(F.x,H.y-Math.min(fy,Math.sqrt(L*L-dz*dz-.01)),F.z);
 const r=(H.y-A.y),a0=Math.atan2(A.z-H.z,r),d0=Math.hypot(A.z-H.z,r),a1=Math.atan2(down.z-H.z,H.y-down.y),d1=Math.hypot(down.z-H.z,H.y-down.y),a=lerp(a0,a1,fl),d=lerp(d0,d1,fl);
 return {A:V(lerp(A.x,F.x,Math.min(1,fl*1.6)),H.y-d*Math.cos(a),H.z+d*Math.sin(a)),pole:V(.12*s,lerp(-1,-.2,fl),lerp(.75,1,fl)),foot:rot(Xa,ph*(1-fl)*1+22*Math.sin(Math.PI*fl)*0+(1-w)*18*fl)}};
// flat palm rolled over the front edge of a bench (top y) while sitting on it
export const edge=(p,s,w,y)=>w>0?{...p,G:p.G.clone().lerp(V(2.35*s,y-.1,.05),w),f:nl(p.f,V(0,-1,.12),w)}:p;
