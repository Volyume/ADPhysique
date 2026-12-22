// family helpers for the b_pull group: pulls, rows, rear delts
import {pose,V,Q,D,lerp,ss,rot,barbell,dumbbell,tower,pulley,link,box,add,rod,steel,chrome,dark,plate,vinyl,out,THREE,scene,along,DIM} from '../kit.js';
export * from '../kit.js';
export const bow=(r,k=1)=>k*4*r*(1-r);
export const trunk=(p)=>V(0,Math.cos(p*D),Math.sin(p*D));      // hip to shoulder direction at pitch p
export const front=(p)=>V(0,-Math.sin(p*D),Math.cos(p*D));     // chest normal at pitch p
export const tube=(pts,r,m,parent=scene)=>{for(let i=1;i<pts.length;i++){rod(pts[i-1],pts[i],r,m,parent);if(i<pts.length-1)add(new THREE.SphereGeometry(r,16,12),m,pts[i],parent)}};
export const disc=(R,w,m,p,parent=scene)=>{const o=add(new THREE.CylinderGeometry(R,R,w,56),m,p,parent);o.rotation.z=Math.PI/2;return o};
export const stackPlates=(x,s,p,R,n,parent=scene)=>{for(let i=0;i<n;i++){const X=s*(x+i*.46);disc(R,.4,plate,V(X,p.y,p.z),parent);disc(R*.84,.44,dark,V(X,p.y,p.z),parent)}};
// D handle: grip along local x, cable eye towards local +y
export function dhandle(){const g=new THREE.Group();scene.add(g);rod(V(-.62,0,0),V(.62,0,0),.16,dark,g);for(const s of [1,-1])rod(V(.62*s,0,0),V(.12*s,1.25,0),.05,dark,g);add(new THREE.SphereGeometry(.13,14,10),chrome,V(0,1.3,0),g);
 g.put=(p,ax,pull)=>{const x=ax.clone().normalize(),y=pull.clone().addScaledVector(x,-pull.dot(x)).normalize();g.position.copy(p);g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,x.clone().cross(y)));g.updateMatrixWorld();return V(0,1.35,0).applyMatrix4(g.matrixWorld)};return g}
// incline prone station. a = pad angle above horizontal. Returns pose parameters.
export function incline({a=35,y=6.1,lo=-.6,hi=4.75,w=2.3,t=.5,post=.7,twin=0,base=[-2.4,4.6]}={}){const p=90-a,T=trunk(p),F=front(p),H=V(0,y,0),pt=(d,n)=>H.clone().addScaledVector(T,d).addScaledVector(F,n);
 const pad=add(box(w,hi-lo,t,.22),vinyl(),pt((hi+lo)/2,1.12+t/2));pad.quaternion.copy(rot(V(1,0,0),p));const pl=add(box(w-.7,hi-lo-.7,.14,.05),steel,pt((hi+lo)/2,1.12+t+.05));pl.quaternion.copy(rot(V(1,0,0),p));
 const u=pt(post,1.2+t),xs=twin?[twin,-twin]:[0];for(const x of xs){rod(V(x,.4,u.z),V(x,u.y,u.z),.24,steel);add(box(.6,.42,base[1]-base[0]),steel,V(x,.24,(base[0]+base[1])/2))}
 for(const z of base)add(box(3.4,.42,.7),steel,V(0,.24,z));
 return {p,T,F,H,pt,rects:[[0,base[0],3.4,.7],[0,base[1],3.4,.7],...xs.map(x=>[x,(base[0]+base[1])/2,.6,base[1]-base[0]])]}}
// legs trailing on the toes
export const toes=(x=1.35,z=-5.3,y=1.97,deg=48)=>(H,s)=>({A:V(x*s,y,z),pole:V(.25*s,-1,.35),foot:rot(V(0,1,0),s*5).multiply(rot(V(1,0,0),deg))});
// high flat bench for prone work (hip at z 0, head to +z)
export function highbench({top=7.5,z0=-4.6,z1=5.3,w=2.2}={}){add(box(w,.45,z1-z0,.2),vinyl(),V(0,top-.225,(z0+z1)/2));add(box(w-.6,.12,z1-z0-.6,.05),steel,V(0,top-.5,(z0+z1)/2));
 const zs=[z0+1,2.2],zf=[z0+.6,4.3];for(const z of zs)add(box(.6,top-.7,.6),steel,V(0,(top-.7)/2+.2,z));for(const z of zf)add(box(3.8,.42,.7),steel,V(0,.24,z));add(box(.6,.42,zf[1]-zf[0]),steel,V(0,.24,(zf[0]+zf[1])/2));add(box(.5,.5,zs[1]-zs[0]),steel,V(0,top-1.9,(zs[0]+zs[1])/2));
 return {rects:[...zf.map(z=>[0,z,3.8,.7]),[0,(zf[0]+zf[1])/2,.6,zf[1]-zf[0]]]}}
export const proneLegs=(y,x=1.0)=>(H,s)=>({A:V(x*s,y,-7.8),pole:V(0,-1,0),foot:rot(V(1,0,0),158)});
// free-standing pull-up station, bar along x at height y, z 0
export function pullstation({y=21.6,x=5.9,bar=.15}={}){rod(V(-x,y,0),V(x,y,0),bar,chrome);
 for(const s of [1,-1]){rod(V(x*s,.4,-1.1),V(x*s,y-1.6,-1.1),.3,steel);tube([V(x*s,y-1.6,-1.1),V(x*s,y-.7,0),V(x*s,y+.3,0)],.3,steel);add(box(.7,.45,7.6),steel,V(x*s,.24,-.9));rod(V(x*s,.45,-4.2),V(x*s,5,-1.1),.17,steel)}rod(V(-x,.7,-4.2),V(x,.7,-4.2),.22,steel);
 return [[x,-.9,.7,7.6],[-x,-.9,.7,7.6]]}
// hanging pull. grip half width gx, under = underhand. m = video state (setup hop to the bar), fault 'kick' or 'rush'
export function pullup(r,{y=21.6,gx=3.0,under=false,m=null,fault='kick'}={}){const q=ss(0,.6,r),b=m?m.bad:0,g=m?1-m.set:0,kick=fault==='kick'?b:0,rush=fault==='rush'?b:0,pt=lerp(-2,-13,q)-15*kick-5*rush;
 const H=V(0,lerp(y-11.75,y-6.15,r)-1.3*g,lerp(.05,-.5,q)+1.25*kick+.45*rush);
 pose({pelvis:H,pitch:pt,neck:lerp(-6,2,r)+6*kick,head:lerp(-8,-4,r),clav:{e:lerp(17,-3,r)+4*rush,p:lerp(0,-6,r)},
  arm:(S,s)=>({G:V(gx*s,y-1.5*g,.5*g),k:V(under?s:-s,0,0),curl:1-.8*Math.min(1,g*4),pole:under?V(.35*s,-1,lerp(.8,.1,r)):V(.95*s,-.8,lerp(.45,-.15,r))}),
  leg:(H,s)=>{const A=H.clone().add(V(.12*s,-6.9,-2.3));let a=38;if(kick||rush){A.lerp(H.clone().add(V(.25*s,-5.0,4.0)),kick+.5*rush);a-=30*kick}if(g){A.lerp(V(1.15*s,.71,.05),g);a*=1-g}return {A,pole:V(.12*s,0,1),foot:rot(V(1,0,0),a)}}});return {H,pt}}
// ---- video helpers ----
// hand on its way to the grip: q 1 = resting place `to`, q 0 = the grip o. via = control point of the path
export const reach=(o,q,{G,via,k,kv,pole,curl=.15,f})=>{if(!(q>0))return o;const u=1-q,bz=(a,v,c)=>v?a.clone().multiplyScalar(u*u).addScaledVector(v,2*u*q).addScaledVector(c,q*q):a.clone().lerp(c,q);
 const n={...o,G:bz(o.G,via,G),k:bz(o.k.clone().normalize(),kv,(k||o.k).clone().normalize()),pole:bz(o.pole,null,pole||o.pole),curl:lerp(o.curl??1,curl,Math.min(1,q*5))};if(o.f)n.f=bz(o.f,null,f||o.f);return n};
// hands resting on the thighs when seated, H = hip height
export const lap=(s,H=5.6,z=1.9,x=1.75)=>({G:V(x*s,H+1.15,z),k:V(-s,0,0),pole:V(s,-.55,-.45)});
export const cleanRep=u=>u<.71?ss(.53,.71,u):u<.75?1:1-ss(.75,.98,u);
// mistake comes first and starts the pull, then a clean rep
export const early=u=>u<.53?[u<.28?ss(.09,.28,u):u<.40?1:1-ss(.40,.52,u),ss(0,.14,u)*(1-ss(.42,.52,u)),1]:[cleanRep(u),0,1];
// mistake at the start position, corrected there, then a clean rep
export const hold0=u=>u<.56?[0,ss(0,.2,u)*(1-ss(.42,.55,u)),1]:[u<.73?ss(.57,.73,u):u<.77?1:1-ss(.77,.98,u),0,1];
// two jerky half reps, then a clean one
export const jerk=(top=.55)=>u=>{for(const t of [0,.25]){const v=(u-t)/.25;if(v>=0&&v<1){const w=v<.32?ss(0,.32,v):v<.62?1:1-ss(.62,1,v);return [top*w,ss(0,.22,v)*(1-ss(.65,1,v)),1]}}return [u<.53?0:cleanRep(u),0,1]};
// normal pull, dropped lowering, then a controlled rep
export const rush=u=>u<.53?[u<.2?ss(0,.2,u):u<.27?1:1-Math.min(1,(u-.27)/.075)**2,ss(.27,.33,u)*(1-ss(.43,.52,u)),1]:[cleanRep(u),0,1];
// keep a travelling hand within arm's length of the shoulder S
export const within=(o,S,q)=>{if(!(q>0))return o;const L=lerp(6.15,5.85,Math.min(1,q*5)),d=o.G.clone().sub(S),n=d.length();if(n>L)o.G=S.clone().addScaledVector(d,L/n);return o};
