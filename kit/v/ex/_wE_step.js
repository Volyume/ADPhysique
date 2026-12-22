import {start,pose,V,D,rot,X,Y,lerp,ss,clamp,keys,toe,stepK,slouch,footShadows,liveFeet,scene,THREE,box,add,dark,M0} from './_wE.js';
export {upPhase,pushFault} from './_i_legs.js';
const mat=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9});
export function crate(x,z,w,h,d){add(box(w,h-.18,d,.08),mat,V(x,(h-.18)/2,z));add(box(w+.1,.2,d+.1,.06),dark,V(x,h-.1,z));return [[x,z,w,d]]}
// step onto a tall box facing it: hips stay back and the trunk leans forward until the leading leg is nearly straight
export function stepFwd(r,arm,m=M0,{h=4.6,zf=3.75,x=1.05,lean=36,rects=[]}={}){const w=m.bad,q=1-m.set,sl=slouch(q),T=h+.71;
 const H=V(keys(r,[[0,0],[.3,-.25],[.5,.25],[.8,.3],[1,0]]),keys(r,[[0,8.52],[.15,8.48],[.36,8.40],[.5,9.1],[.8,12.4],[1,h+8.52]]),keys(r,[[0,-.05],[.15,-.15],[.36,.45],[.5,1.0],[.8,3.2],[1,3.7]])),p=keys(r,[[0,2],[.2,8],[.42,lean],[.62,lean-6],[.85,10],[1,2]])*(1-w*1.05)+sl.pitch;
 H.z+=1.1*w*Math.sin(Math.PI*clamp(r/.95));const ap=s=>{const k=stepK(m.set,s,[[.1,.5],[.5,.9]],.35);return {z:-1.7*(1-k.k),y:k.y}};if(q){H.z+=(ap(1).z+ap(-1).z)/2;H.y-=.08*Math.sin(Math.PI*q)}
 const L=()=>({A:V(x,keys(r,[[0,.71],[.13,h-.2],[.24,T+.95],[.36,T]]),keys(r,[[0,0],[.13,-.7],[.24,1.8],[.36,zf]])),foot:rot(Y,5).multiply(rot(X,keys(Math.min(r,.36),[[0,0],[.07,13],[.15,-5],[.28,-6],[.36,0]]))),pole:V(.08,.2,1)});
 const R=()=>{const l=.5;if(r<=l)return {...toe(V(-x,.71,0),-1,keys(r,[[0,0],[.28,2],[l,50]]),-5),pole:V(-.06,.1,1)};const f=toe(V(-x,.71,0),-1,50,-5),u=(r-l)/(1-l),a=lerp(50,0,ss(.55,1,u));toe(V(0,0,0),-1,50*(1-ss(0,.3,u)));
  return {A:V(-x,keys(u,[[0,f.A.y],[.35,h+.1],[.62,T+1.6],[.8,T+1.5],[1,T]]),keys(u,[[0,f.A.z],[.35,-.35],[.62,1.2],[.8,2.75],[1,zf]])),foot:rot(Y,-5).multiply(rot(X,a)),pole:V(-.06,.2,1)}};
 pose({pelvis:H,pitch:p,spine:sl.spine,neck:-p*.35+sl.neck,head:-p*.2+sl.head,clav:{p:sl.p},arm,leg:(h_,s)=>{const o=s>0?L():R();if(q){const a=ap(s);o.A.z+=a.z;o.A.y+=a.y}return o}});liveFeet(rects)}
// step up sideways: the left foot goes flat onto the box beside, the right leg hangs clear of the floor at the top
export function stepSide(r,arm,m=M0,{h=3.3,xb=2.55,x=1.0,rects=[]}={}){const w=m.bad*(1-ss(.5,.8,r)),q=1-m.set,sl=slouch(q),T=h+.71;
 const H=V(keys(r,[[0,-.1],[.18,-.45],[.36,.12],[.5,.62],[.75,1.35],[1,1.5]]),keys(r,[[0,8.52],[.18,8.46],[.36,8.15],[.5,8.5],[.75,10.7],[1,h+8.50]]),keys(r,[[0,0],[.18,-.1],[.36,-.62],[.5,-.85],[.75,-.4],[1,-.05]])),p=keys(r,[[0,2],[.36,17],[.5,22],[.75,12],[1,2]])+sl.pitch;H.y+=.30*w;H.x-=.45*w;
 const ap=s=>{const k=stepK(m.set,s,[[.1,.5],[.5,.9]],.35);return {x:-1.5*(1-k.k),y:k.y}};if(q){H.x+=(ap(1).x+ap(-1).x)/2;H.y-=.08*Math.sin(Math.PI*q)}
 const L=()=>({A:V(keys(r,[[0,x],[.13,x-.05],[.25,1.7],[.36,xb]]),keys(r,[[0,.71],[.13,h+.35],[.24,T+.85],[.36,T]]),keys(r,[[0,0],[.13,-.15],[.36,0]])),foot:rot(Y,8).multiply(rot(X,keys(Math.min(r,.36),[[0,0],[.10,16],[.24,-3],[.36,0]]))),pole:V(.22,.15,1)});
 const R=()=>{const l=.46;if(r<=l)return {...toe(V(-x,.71,0),-1,keys(r,[[0,0],[.34,2],[l,40]])+18*w,-6),pole:V(-.08,.1,1)};const f=toe(V(-x,.71,0),-1,40,-6),u=(r-l)/(1-l);toe(V(0,0,0),-1,40*(1-ss(0,.3,u)));
  return {A:V(keys(u,[[0,f.A.x],[.4,-.62],[1,-.02]]),keys(u,[[0,f.A.y],[.12,1.5],[.31,2.15],[.5,2.95],[.75,3.7],[1,h+.72]]),keys(u,[[0,f.A.z],[.5,.55],[1,.95]])),foot:rot(X,lerp(40,14,u)),pole:V(-.05,.2,1)}};
 pose({pelvis:H,pitch:p,roll:keys(r,[[0,0],[.36,-3],[1,0]])+5*w,spine:sl.spine,neck:-p*.35+sl.neck,head:-p*.2+sl.head,clav:{p:sl.p},arm:arm(H,p),leg:(h_,s)=>{const o=s>0?L():R();if(q){const a=ap(s);o.A.x+=a.x;o.A.y+=a.y}return o}});liveFeet(rects)}
