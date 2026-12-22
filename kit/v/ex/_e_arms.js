// shared helpers for the arms group (curls, extensions, wrist curls)
import {pose as pose0,B,bi,V,Q,D,lerp,rot,ss,barbell,dumbbell,along,bench,tower,pulley,link,box,rod,add,vinyl,steel,dark,chrome,plate,out,DIM,THREE,scene} from '../kit.js';
const X=V(1,0,0);
// the kit leaves the thumb open; close it round the handle after the pose is solved. o.thumb=false keeps it open
// the kit lets a bent wrist drag the forearm with it: solve once with straight wrists, keep those forearms, then hang the bent hand on them
function solve(P){pose0(P);const N={},R={};let bent=false;for(const k of ['L','R']){const o=out[k],fa=o.W.clone().sub(o.E).normalize();if(fa.dot(o.f)<.995)bent=true;N[k]={W:o.W.clone(),fa,k:o.k.clone().addScaledVector(fa,-o.k.dot(fa)).normalize()}}if(!bent)return;
 pose0({...P,arm:(S,s)=>{const a=P.arm(S,s),n=N[s>0?'L':'R'],pm=n.fa.clone().cross(n.k).multiplyScalar(s);return {...a,f:n.fa,k:n.k,G:n.W.clone().addScaledVector(n.fa,a.gr??DIM.GR).addScaledVector(pm,a.gp??DIM.GP)}}});
 for(const k of ['L','R'])for(const b of ['lowerarm01.','lowerarm02.'])R[b+k]=B[bi[b+k]].R.clone();pose0(P);
 for(const k of ['L','R']){const w=B[bi['wrist.'+k]],old=w.p.clone();for(const n of ['lowerarm01.','lowerarm02.','wrist.']){const b=B[bi[n+k]];if(n!=='lowerarm01.'){const q=B[b.parent];b.p.copy(b.h).sub(q.h).applyQuaternion(q.R).add(q.p)}if(R[n+k])b.R.copy(R[n+k])}
  const d=w.p.clone().sub(old),wi=bi['wrist.'+k];B.forEach((b,i)=>{if(i===wi)return;for(let q=b.parent;q>=0;q=B[q].parent)if(q===wi){b.p.add(d);break}})}}
export function pose(P){solve(P);for(const k of ['L','R']){const o=out[k],s=k==='L'?1:-1,on=P.thumb&&P.thumb[k]!=null?P.thumb[k]:1;if(!on)continue;const pm=o.f.clone().cross(o.k).multiplyScalar(s);
 const T=[[.55,.30,.62],[.05,.62,.72],[-.45,.80,.25]];
 for(let i=1;i<=3;i++){const b=B[bi['finger1-'+i+'.'+k]],q=B[b.parent],d=b.t.clone().sub(b.h).applyQuaternion(b.R).normalize(),t=T[i-1],g=o.k.clone().multiplyScalar(t[0]).addScaledVector(o.f,t[1]).addScaledVector(pm,t[2]).normalize();
  b.p.copy(b.h).sub(q.h).applyQuaternion(q.R).add(q.p);b.R.premultiply(Q().setFromUnitVectors(d,d.clone().lerp(g,on).normalize()))}}}
// sagittal direction: a deg from straight down, turning forward (90 forward, 180 up). x = sideways part (outwards +)
export const dir=(s,a,x=0)=>{const c=Math.sqrt(1-x*x);return V(s*x,-c*Math.cos(a*D),c*Math.sin(a*D))};
// g: 0 palm supinated, 90 neutral, 180 pronated. w: wrist flexion deg. gx: force the hand to this x
export function fk(S,s,{u,fa,g=0,w=0,gx=null,curl=1,gr=DIM.GR,gp=DIM.GP}){u=u.clone().normalize();fa=fa.clone().normalize();
 const n=fa.clone().cross(X).normalize(),k0=X.clone().multiplyScalar(s*Math.cos(g*D)).addScaledVector(n,Math.sin(g*D)),k=k0.addScaledVector(fa,-k0.dot(fa)).normalize();
 const p0=fa.clone().cross(k).multiplyScalar(s),f=fa.clone().multiplyScalar(Math.cos(w*D)).addScaledVector(p0,Math.sin(w*D)).normalize(),pm=f.clone().cross(k).multiplyScalar(s);
 const G=S.clone().addScaledVector(u,DIM.LUP).addScaledVector(fa,DIM.LF).addScaledVector(f,gr).addScaledVector(pm,gp);if(gx!=null)G.x=s*gx;
 return {G,f,k,pole:u.clone().multiplyScalar(DIM.LUP).addScaledVector(fa,-DIM.LF),curl,gr,gp,pm}}
export const stand=(x=1.25,z=0)=>(H,s)=>({A:V(x*s,.71,z),pole:V(.12*s,0,1)});
export const palm=k=>{const o=out[k];return o.f.clone().cross(o.k).multiplyScalar(k==='L'?1:-1)};
// relaxed arm at the side
export const hang=(S,s)=>fk(S,s,{u:dir(s,-2,.14),fa:dir(s,12,.10),g:85,curl:.45});
// cambered curl bar. local y = side the palms look away from the wrist; hands go on the slope at x=EZX
export const EZX=2.05,EZY=-.23,EZA=20;
export function ez({R=1.35}={}){const g=barbell({plates:[[R,.36]],half:5.9,grip:4.1});g.children[0].visible=false;const p=[[0,0],[.65,0],[1.42,-.46],[2.68,0],[4.2,0]];
 for(const s of [1,-1])for(let i=0;i<4;i++){rod(V(s*p[i][0],p[i][1],0),V(s*p[i+1][0],p[i+1][1],0),.14,chrome,g);add(new THREE.SphereGeometry(.14,18,14),chrome,V(s*p[i+1][0],p[i+1][1],0),g)}return g}
// place a bar held in both hands, local y along the palms' common direction
export function holdBar(b,yo=0){const a=out.L,c=out.R,y=palm('L').add(palm('R'));y.x=0;y.normalize();const z=X.clone().cross(y);b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,y,z));b.position.copy(a.G).add(c.G).multiplyScalar(.5).addScaledVector(y,-yo);b.position.x=0}
export const band=()=>new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.55,metalness:0});
// straight cable bar with a ring; ring along local -y or towards a point
export function cbar(half=2.7){const g=new THREE.Group();scene.add(g);const c=add(new THREE.CylinderGeometry(.14,.14,half*2,24),chrome,null,g);c.rotation.z=Math.PI/2;for(const s of [1,-1]){const e=add(new THREE.CylinderGeometry(.19,.19,.16,24),steel,V(s*half,0,0),g);e.rotation.z=Math.PI/2}
 const h=link(.09,steel);const col=add(new THREE.CylinderGeometry(.22,.22,.4,24),steel,null,g);col.rotation.z=Math.PI/2;g.aim=to=>{const d=to.clone().sub(g.position).normalize(),e=g.position.clone().addScaledVector(d,.75);h.set(g.position,e);return e};return g}
// single handle: tube grip with two straps meeting at an apex; returns the apex
export function dhandle(m=steel){const g=link(.17,dark),a=link(.05,m),b=link(.05,m);return {set(G,k,to,len=1.35){const p=G.clone().addScaledVector(k,.62),q=G.clone().addScaledVector(k,-.62),d=to.clone().sub(G).normalize(),e=G.clone().addScaledVector(d,len);g.set(p,q);a.set(p,e);b.set(q,e);return e}}}
// rope: two strands from the hands (leaving on the thumb side) to a joint that sits on the line to the pulley
export function rope(L=3.0){const st=['L','R'].map(()=>[link(.13,dark),link(.13,dark),add(new THREE.SphereGeometry(.27,20,16),dark)]),el=['L','R'].map(()=>add(new THREE.SphereGeometry(.13,14,10),dark)),j=add(new THREE.SphereGeometry(.2,20,16),steel);
 return {set(P){const T=['L','R'].map(k=>out[k].G.clone().addScaledVector(out[k].k,.55)),M=T[0].clone().add(T[1]).multiplyScalar(.5),h=Math.sqrt(Math.max(.3,L*L-T[0].distanceToSquared(M))),J=M.clone().addScaledVector(P.clone().sub(M).normalize(),h);
  ['L','R'].forEach((k,i)=>{const o=out[k],e=o.G.clone().addScaledVector(o.k,-.72);st[i][0].set(e,T[i]);st[i][1].set(T[i],J);st[i][2].position.copy(e);el[i].position.copy(T[i])});j.position.copy(J);return J}}}
// ---- preacher bench. arms slope A deg from straight down (forward). call with the solved shoulder/elbow
export const PRE={A:48,pel:V(0,5.35,0),pitch:14,clav:{e:2,p:14}};
export function preacher({w=5.4,seat=true,post=true}={}){const g=new THREE.Group();scene.add(g);const pad=add(box(w,.6,3.5,.26),vinyl(),null,g);
 if(seat){add(box(2.7,.6,2.6,.26),vinyl(),V(0,4.2,-.1),g);add(box(.7,3.7,.7),steel,V(0,2.05,-.2),g);add(box(3.6,.45,.8),steel,V(0,.24,-.9),g)}
 add(box(.7,.45,6.2),steel,V(0,.26,1.7),g);add(box(2.9,.45,.8),steel,V(0,.24,4.6),g);const up=link(.34,steel,g);
 g.rects=[[0,-.9,3.6,.8],[0,1.7,.7,6.2],[0,4.6,2.9,.8]];
 g.fit=o=>{const u=o.E.clone().sub(o.S);u.x=0;u.normalize();const n=V(0,u.z,-u.y),c=o.E.clone();c.x=0;c.addScaledVector(n,-.43-.3).addScaledVector(u,-.05);pad.position.copy(c);pad.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,n,X.clone().cross(n)));const b=c.clone().addScaledVector(n,-.3);up.set(V(0,.4,b.z),b);g.c=c;g.n=n;g.u=u};return g}
export const preLeg=(H,s)=>({A:V(2.15*s,.71,3.0),pole:V(.3*s,1,.7)});
// ---- seated with the forearms on the thighs
export const WR={seat:4.47};
export function sit(P){pose({pelvis:V(0,5.2,0),pitch:42,spine:20,neck:-10,head:-6,clav:{e:-6,p:6},leg:(H,s)=>({A:V(1.75*s,.71,3.45),pole:V(.12*s,1,.6)}),...P})}
export const fore=(S,s,r,o={})=>{const ey=6.14+(o.dy||0),ex=s*(o.ex??2.0),E=V(ex,ey,S.z-Math.sqrt(DIM.LUP**2-(S.y-ey)**2-(S.x-ex)**2)),fa=o.tilt?V(-.03*s,-.02+Math.sin(o.tilt*D),Math.cos(o.tilt*D)).normalize():V(-.03*s,-.02,1).normalize(),u=E.clone().sub(S);const w=lerp(o.lo??-48,o.hi??48,r),q=fk(S,s,{u,fa,g:o.g??0,w,curl:lerp(.62,1,ss(0,.55,r)),gr:lerp(1.22,DIM.GR,ss(0,.55,r))});
 q.G.sub(S).addScaledVector(u.clone().normalize(),-DIM.LUP).add(E);q.pole=u.clone().multiplyScalar(1).addScaledVector(fa,-DIM.LF);return q};
// free hand resting on top of its own thigh. H: hip, K: knee
export const onThigh=(S,s,t=.62,o={})=>({G:V(s*(o.x??1.5),(o.y??5.2)+.95,3.5*t),f:V(-.25*s,-.12,1),k:V(-s,-.05,-.25),pole:V(s*1,-.2,-.6),curl:.18,gp:.12});
// ---- hinged kickback, left arm working, right hand braced on the right thigh
export function kick(r,o={}){const q=o.q||0,du=o.du||0,df=o.df||0,T=()=>{const l=out.legR;if(!l)return {G:V(-1.5,6.9,1),f:V(0,-1,.3)};const d=l.K.clone().sub(l.H).normalize(),n=V(0,-d.z,d.y).multiplyScalar(-1);return {G:l.H.clone().lerp(l.K,.80-.48*q).addScaledVector(n,.92),f:d}};const P={pelvis:V(0,8.05+.4*q,-1.5+1.0*q),pitch:66-40*q,neck:-16+16*q,head:-10+10*q,thumb:{R:0},clav:{L:{e:2,p:-6},R:{e:0,p:4}},
 leg:(H,s)=>s>0?{A:V(1.3,.71,o.zb??-1.4),pole:V(.12,0,1)}:{A:V(-1.25,.71,o.zf??1.0),pole:V(-.12,0,1)},
 arm:(S,s)=>s>0?fk(S,s,{u:dir(s,-91+72*q+du,.08+(o.dx||0)),fa:dir(s,lerp(4,-81,r)+44*q+df,.15+(o.dx||0)),g:90}):({...T(),k:V(1,0,0),pole:V(-1,.2,-.5),curl:.22,gp:.1})};pose(P);pose(P)}
export const wbench=()=>{const b=bench({y:WR.seat,z0:1.1,z1:-3.2,w:3.0});return b};
// free hand lying palm-down on its thigh just above the knee
export const freeThigh=(S,s)=>{const l=out[s>0?'legL':'legR'];if(!l)return onThigh(S,s);const d=l.K.clone().sub(l.H).normalize(),n=V(0,d.z,-d.y);return {G:l.H.clone().lerp(l.K,.78).addScaledVector(n,.92),f:d,k:V(-s,0,0),pole:V(s,-.1,-.6),curl:.22,gp:.1}};
export const sit2=P=>{sit(P);sit(P)};
// ---- video helpers (setup and mistakes). P: pose parts {pelvis,pitch,spine,neck,head,clav}. All leave P untouched for q=0 / b=0
// setup: bent over at the hips (picking the weight up), or slouched
export function vHinge(P,q,p=38){if(!q)return P;const a=30*q*p/38*D,b=6*q*D,o={...P};o.pelvis=P.pelvis.clone().add(V(0,-DIM.LT*(1-Math.cos(a))-DIM.LS*(1-Math.cos(b)),DIM.LS*Math.sin(b)-DIM.LT*Math.sin(a)));o.pitch=(P.pitch||0)+p*q;o.spine=(P.spine||0)+10*q;o.neck=(P.neck||0)-4*q;return o}
export function vSlouch(P,q,k=1){if(!q)return P;q*=k;const c=P.clav||{};return {...P,pelvis:P.pelvis.clone().add(V(0,-.06*q,.1*q)),spine:(P.spine||0)+24*q,neck:(P.neck||0)+13*q,head:(P.head||0)+8*q,clav:{e:(c.e||0)-3*q,p:(c.p||0)+9*q}}}
// body swing for the faulty rep: dips forward, then throws the hips forward and leans back. returns [P, back 0..1]
export function vSwing(P,r,m,k=1){if(!m.f)return [P,0];const w=r<.5?Math.sin(Math.PI*r/.5):0,b=ss(.3,.95,r),o={...P};o.pelvis=P.pelvis.clone().add(V(0,-.08*w-.02*b,(-.75*w+1.0*b)*k));o.pitch=(P.pitch||0)+(15*w-19*b)*k;o.neck=(P.neck||0)+8*b*k;return [o,b]}
// push the elbow outwards while the hand stays where it is
export const vWing=(a,s,b,k=5)=>{if(b)a.pole=a.pole.clone().add(V(s*k*b,0,0));return a};
export const mixA=(a,o,t)=>t?{...a,G:a.G.clone().lerp(o.G||a.G,t),f:o.f?(a.f||o.f).clone().lerp(o.f,t).normalize():a.f,k:o.k?a.k.clone().lerp(o.k,t).normalize():a.k,pole:o.pole?a.pole.clone().normalize().lerp(o.pole.clone().normalize(),t):a.pole}:a;
// colour the mistake on one side only (single-arm work). s=1 the figure's left. call before start()
export function redSide(s=1){scene.traverse(o=>{const m=o.material;if(!o.isMesh||o.frustumCulled||!m.isMeshPhysicalMaterial||m.userData.rs)return;m.userData.rs=1;const f=m.onBeforeCompile,g=`step(0.,${s>0?'':'-'}vR.x)*`;
 m.onBeforeCompile=(h,r)=>{f(h,r);h.fragmentShader=h.fragmentShader.replace('uBad[i]*mB',g+'uBad[i]*mB').replace('uRed*sd,-uW[i]*mM','uRed*sd,-uW[i]*'+g+'mM')}})}
// mistake that already shows in the start position: goes wrong at r=0, a faulty rep, corrected back at r=0, then a clean rep. pk: how far the faulty rep goes
export const vAtStart=(pk=1)=>u=>u<.13?[0,ss(0,.13,u)]:u<.29?[pk*ss(.13,.29,u),1]:u<.34?[pk,1]:u<.50?[pk*(1-ss(.34,.50,u)),1]:u<.53?[0,1]:u<.63?[0,1-ss(.53,.63,u),0]:u<.79?[ss(.63,.79,u),0,0]:u<.82?[1,0,0]:[u>.985?0:1-ss(.82,.98,u),0,0];
// wrist curls: body for the setup (sitting taller, forearms still above the thighs) and forearm options for the mistake
export const vSit=(q,b=0)=>q||b?{pitch:42-18*q-7*b,spine:20-8*q,neck:-10+8*q}:{};
// preacher: shoulders and arms off the pad. t 0..1
export const vOff=(t,b=0)=>t?{pelvis:PRE.pel.clone().add(V(0,.6*b,0)),pitch:PRE.pitch-11*t,clav:{e:PRE.clav.e+9*t,p:PRE.clav.p-4*t}}:{};
