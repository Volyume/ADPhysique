// shared helpers of group wH (push-up, bench and floor press variants, flys, rings, throws)
import {start,pose,V,Q,D,lerp,rot,ss,clamp,barbell,dumbbell,along,bench,box,add,rod,steel,chrome,dark,vinyl,plate,out,DIM,THREE,scene,link,mid,bd,onBench,legsBench,pairDB,flyArm,reachY,VA,seq,keepAmber,redArm,midFault,riseFault,plank,palm,toes,padPress,incPath,pausePh,standPress,columns,column1,handlesUp,handles,sweep,split,bandLink,bandGrip,bandMat,handOnHip,landmine,pth} from './_wB.js';
import {thumbFlat} from './_wD.js';
import {layY,headRest,hipIK,footAlong,thumb,tk,chestF} from './_f_glutes_core_neck.js';
export * from '../kit.js';
export {start,pose};
export {bd,onBench,legsBench,pairDB,flyArm,reachY,VA,seq,keepAmber,redArm,midFault,riseFault,plank,palm,toes,padPress,incPath,pausePh,standPress,columns,column1,handlesUp,handles,sweep,split,bandLink,bandGrip,bandMat,handOnHip,landmine,pth,thumbFlat,layY,headRest,hipIK,footAlong,thumb,tk,chestF};
export const X1=V(1,0,0),Y1=V(0,1,0),Z1=V(0,0,1);
export const BL=DIM.LT+DIM.LS-.05,SHL=5.4;
export const nl=(a,b,w)=>a.clone().normalize().lerp(b.clone().normalize(),w).normalize();
const M_=()=>out.L.S.clone().add(out.R.S).multiplyScalar(.5);
// ---- push-up body with everything the variants need. toe point T, shoulders at height sh.
// sway: shoulders moved sideways (feet stay), roll + twist: trunk turned, hip: extra hip offset, bend: spine, pike: hips off the straight line
export const puRects=(X=2.75,Z=5,fx=.95)=>[[X,Z,1.1,2],[-X,Z,1.1,2],[fx,-8,.9,1],[-fx,-8,.9,1],[0,0,2.6,9]];
export function pu({toe=V(0,.12,-8.4),sh,phi=74,sx=.95,sway=0,roll=0,twist=0,lift=0,spine=0,neck=-14,head=-8,clav,arm,leg=null,kneel=0,sag=0,twk=.8,hz=null,flat=true,thumb=null}){
 const o={toe,sh,phi,sx,neck,head,clav,arm,kneel,sag},g=plank(o);
 if(!(sway||roll||twist||lift||spine||leg||hz!=null)){if(flat)thumbFlat();return g}
 const S0=M_(),a=toes(toe,phi,1).A,d=g.P.clone().sub(a),yw=Math.asin(clamp(sway/Math.max(4,S0.z-a.z)))/D,R=rot(Y1,yw),P=a.clone().setX(0).add(V(0,d.y+lift,d.z).applyQuaternion(R));let pt=g.pt;
 const lg=(H,s)=>{const t=toes(V(toe.x+s*sx,toe.y,toe.z),phi,s),n={A:t.A,foot:t.foot,pole:V(.05*s,-1,0)};return leg?leg(H,s,n):n};
 for(let i=0;i<14;i++){pose({pelvis:P,pitch:pt,yaw:yw,roll,twist:twist-roll*twk,spine:spine+(sag>0?-34*sag:0),neck,head,clav,arm,leg:lg,thumb:thumb||(flat?{L:0,R:0}:undefined)});const S=M_();pt+=(S.y-sh)*8;if(hz!=null)P.z+=hz-S.z}
 if(flat)thumbFlat();return {P,pt}}
export const puArm=(X=2.75,Z=5,turn=4,pole=[1,.2,-1])=>(S,s)=>({...palm(X,Z,s,turn),pole:V(s*pole[0],pole[1],pole[2])});
// leg taken off the floor: knee towards K (relative to the hip), shin direction sd; w 0..1 from the toes to there
export const tuckLeg=(H,s,n,w,kd,sd,pf=20)=>{if(!(w>0))return n;const K=H.clone().addScaledVector(kd.clone().normalize(),DIM.LT),A1=K.clone().addScaledVector(sd.clone().normalize(),DIM.LS-.02),A=n.A.clone().lerp(A1,w),pole=nl(V(.25*s,-1,.0),kd,ss(0,.35,w)),k=hipIK(H,A,pole),f=footAlong(k,A,pole,pf);
 return {A,pole,foot:n.foot.clone().slerp(f,ss(0,.5,w))}};
// ---- lying bench press with a bar. a(S,s,r,M) may change the arm
export const rack=(rx=4.6,z=-7.2,h=9.6)=>{for(const s of [1,-1]){add(box(.55,h,.55),steel,V(rx*s,h/2,z));add(box(.7,.42,4.2),steel,V(rx*s,.24,z));rod(V(rx*s,h-.7,z+.3),V(rx*s,h-.7,z+1),.13,chrome);rod(V(rx*s,h-.7,z+1),V(rx*s,h-.1,z+1.1),.13,chrome)}rod(V(-rx,.9,z-.7),V(rx,.9,z-.7),.2,steel);return [[rx,z,.7,4.2],[-rx,z,.7,4.2]]};
export function benchX(bar,{gx=3.6,topY=11.15,topZ=-5.35,yb=6.95,zb=-4.15,rx=4.6,k=[-1,0,0],pole0=[1,-1,.55],pole1=null,legs=null,bad=()=>({}),after=()=>{},noRack=false,sec=['triceps','front_delts'],...ex}){
 const bn=bench({y:4.4,z0:1.0,z1:-7.6}),rr=noRack?[]:rack(rx);pole1=pole1||pole0;
 start({primary:'chest',secondary:sec,first:'lower',setup:{cam:ex.cam2},follow:0,...ex,rects:[...bn.rects,...rr,...(ex.rects||[])],update(r,M){const x=M.bad,q=1-M.set,k1=Math.min(1,q*2),k2=Math.max(0,q*2-1),b=bad(x,r)||{};
  const G=V(0,lerp(topY,yb,r)-(topY-9.8)*k2+(b.y||0),lerp(topZ,zb,r)+(-6.5-topZ)*k1+(b.z||0));
  pose({pelvis:V(0,5.62,0),pitch:-90,neck:4,twist:b.twist||0,clav:{e:-3+(b.e||0),p:-6+(b.p||0)},arm:(S,s)=>{const pl=V(...pole0).lerp(V(...pole1),r).add(V(...(b.pole||[0,0,0])));pl.x*=s;const o={G:V(gx*s,G.y+(b.tip||0)*s,G.z),k:V(k[0]*s,k[1],k[2]),pole:pl};if(b.f)o.f=V(b.f[0]*s,b.f[1],b.f[2]).normalize();if(b.k)o.k=V(b.k[0]*s,b.k[1],b.k[2]);return o},
   leg:legs?(H,s)=>legs(H,s,M,r):legsBench()});bar.position.copy(G);bar.rotation.z=b.tip?Math.atan2(b.tip,gx):0;after(G,r,M)}})}
// swiss (multi-grip) bar: rectangular frame with neutral handles at +-gx
export function swissBar(gx=2.55,W=6.4){const b=barbell({grip:W,half:W+4.5});b.children[0].visible=false;const hz=.95;
 for(const z of [hz,-hz]){rod(V(-4.4,0,z),V(4.4,0,z),.14,steel,b)}for(const s of [1,-1]){rod(V(4.4*s,0,-hz),V(4.4*s,0,hz),.16,steel,b);add(new THREE.SphereGeometry(.16,16,10),steel,V(4.4*s,0,hz),b);add(new THREE.SphereGeometry(.16,16,10),steel,V(4.4*s,0,-hz),b);rod(V(4.4*s,0,0),V(W*s,0,0),.16,chrome,b);rod(V(gx*s,0,-hz),V(gx*s,0,hz),.17,dark,b);rod(V((gx-1.35)*s,0,-hz),V((gx-1.35)*s,0,hz),.14,steel,b)}return b}
// hexagonal trap bar, neutral handles at +-gx, sleeves out to the sides
export function trapBar(gx=3.1,plates=[[2.25,.42]]){const b=barbell({grip:6.3,half:9.4,plates});b.children[0].visible=false;const p=[[2.3,3.5],[4.6,0],[2.3,-3.5]],c=(a,e,r,m)=>{rod(a,e,r,m,b)};
 for(const s of [1,-1]){const q=p.map(([x,z])=>V(x*s,0,z));c(q[0],q[1],.16,steel);c(q[1],q[2],.16,steel);for(const v of q)add(new THREE.SphereGeometry(.16,16,10),steel,v,b);c(q[1],V(6.3*s,0,0),.16,chrome);const z=3.5*(1-(gx-2.3)/2.3);c(V(gx*s,0,-z),V(gx*s,0,z),.14,steel);c(V(gx*s,0,-.75),V(gx*s,0,.75),.175,dark)}for(const z of [3.5,-3.5])c(V(-2.3,0,z),V(2.3,0,z),.16,steel);return b}
// ---- push-ups with the feet in suspension straps. state r: 0..1 chest down, 0..-1 knees drawn in
import {line,bend,straps} from './_wD2.js';
export function trxFeet({HX=2.45,down=1.95,...ex}){const ZA=-6.6,st=straps(ZA),LR=9.75,ay=z=>12.4-Math.sqrt(LR*LR-(z-ZA)**2),A0=V(0,ay(-8.0),-8.0);let hz=null;
 start({primary:'chest',follow:0,cam:[27,5,21],cam2:[-29,7,14],setup:{cam:[27,5,21]},...ex,fault:{red:['lower_back','hips'],cam:[34,5,7],phase:seq([[0,0,.9,0,1],[0,0,1.2,1,1],[0,0,.8,1,0],[0,1,1.3,0,0],[1,1,.15,0,0],[1,0,1.1,0,0],[0,0,.15,0,0]])},rects:[...st.rects,[HX,5,1.1,2],[-HX,5,1.1,2],[0,-1,2.6,9]],update(r0,M){const x=M.bad,q=1-M.set,r=Math.max(0,r0),t=Math.max(0,-r0);
  const z=lerp(A0.z,-1.9,t),foot=rot(X1,lerp(lerp(118,124,r),128,t)),mk=(z,f,put)=>(H,s)=>{const A=V(.8*s,ay(z),z);if(put)st.put(s>0?0:1,A,f);return {A,foot:f,pole:V(.05*s,-1,lerp(0,1.2,t))}};
  const base=(h,leg)=>({neck:-14,head:-8,clav:{p:lerp(5,-6,r)},leg,arm:(S,s)=>({...palm(HX,h,s,4),pole:V(s,.2,-1)})}),L0=mk(A0.z,rot(X1,118),0);
  if(hz==null)hz=line(A0,5.12,base(5,L0)).S.z+.12;const leg=mk(z,foot,1),B=line(A0,lerp(5.12,down,r),base(hz,t>0?L0:leg)),P=base(hz,leg);
  if(q)bend(B,B.P.clone().add(V(0,-1.0*q,-.15*q)),{...P,spine:-20*q,neck:-14+14*q},B.S.clone().add(V(0,-.5*q,-.1*q)));
  else if(t>0||x)bend(B,B.P.clone().add(V(0,.35*t-1.4*x,.1*t-.2*x)),{...P,spine:16*t-32*x,neck:-14+5*t+5*x},B.S.clone().add(V(0,-.05*x,-.05*t-.15*x)));thumbFlat()}})}
// ---- suspension frame in front of a lifter who leans forward (same frame as the suspended chest press). hooks at +-x, height y
export function trxFrame({AY=19.2,AZ=4,PZ=11,x=2.6,low=1.0}={}){add(box(.9,AY+.6,.9),steel,V(0,(AY+.6)/2,PZ));add(box(6.4,.45,.9),steel,V(0,.23,PZ));add(box(.9,.45,5),steel,V(0,.23,PZ+1.6));
 add(box(.7,.6,PZ-AZ+.6),steel,V(0,AY,(PZ+AZ)/2));rod(V(0,AY-3.2,PZ-.3),V(0,AY-.3,PZ-3.4),.22,steel);add(box(2*x+.8,.6,.6),steel,V(0,AY,AZ));for(const s of [1,-1])rod(V(x*s,AY-.2,AZ),V(x*s,AY-.8,AZ),.22,dark);return {T:s=>V(x*s,AY-.75,AZ),rects:[[0,PZ,6.4,.9],[0,PZ+1.6,.9,5]]}}
// ---- fly leaning into straps or rings: the straps keep their length, so the body sinks as the arms open. r 0 = wide, 1 = hands together
export function leanFly({T,toe=V(0,.12,-7.6),phi=[64,54],th=[80,6],b=28,sh=[7,9.6],len,badB=62,j0=.5,...ex},draw){const memo={};
 start({primary:'chest',secondary:['front_delts'],first:'lift',follow:0,cam:[24,6,29],cam2:[-29,9,17],setup:{cam:[-29,9,17]},...ex,update(r,M){const x=M.bad,j=1-M.set,key=[r,x,j].join();
  const mk=h=>{const ph=lerp(...phi,r),clav={p:lerp(-7,6,r)};let pt=45;const f=()=>plank({toe,sh:h,phi:ph,neck:-12,head:-6,kneel:j0*j,clav,arm:(S,s)=>flyArm(S,s,pt,lerp(...th,r),b+badB*x+30*j,.12)});let g;for(let i=0;i<3;i++){g=f();pt=g.pt}return ()=>pose({pelvis:g.P,pitch:pt,neck:-12+14*j0*j,head:-6,clav,arm:(S,s)=>flyArm(S,s,pt,lerp(...th,r),b+badB*x+30*j,.12),leg:(H,s)=>{const t=toes(V(toe.x+s*.95,toe.y,toe.z),ph,s);return {A:t.A,foot:t.foot,pole:V(.05*s,-1,0)}}})};
  let h=memo[key]??lerp(...sh,r)-.8*j;if(memo[key]==null){for(let i=0;i<7;i++){mk(h);const G=out.L.G,t=T(1),d=len*len-(G.x-t.x)**2-(G.z-t.z)**2;h+=(t.y-Math.sqrt(Math.max(1,d))-G.y)*.9}memo[key]=h}mk(h)();draw(r,M)}})}
// ---- standing chest work in a split stance. G(r,x,s) grip point of the left hand (x mirrored), body(r,x,j) extra trunk changes
export function standX({G,k=[-1,.12,0],pole=[1,-.8,-.35],body=()=>({}),arm=null,leg=null,p=[-7,5],pitch=5,j0=[3.3,10.3,2.0],sec=['triceps','front_delts'],one=false,free=null,thumb,...ex},after=()=>{}){
 start({primary:'chest',secondary:sec,first:'lift',setup:{cam:ex.cam2},follow:0,...ex,update(r,M){const x=M.bad,j=1-M.set,b=body(r,x,j,M)||{},H=V(b.x||0,8.3-.1*j+(b.y||0),.05-.4*j+(b.z||0)),pc=lerp(...p,r)+(b.p||0);
  pose({pelvis:H,thumb:thumb||(one?{R:0}:undefined),pitch:pitch-3*j+(b.pitch||0),spine:9*j+(b.spine||0),twist:b.twist||0,yaw:b.yaw||0,neck:-2+5*j+(b.neck||0),clav:one?{L:{e:-1+(b.e||0),p:pc},R:{e:-1}}:{e:-1+(b.e||0),p:pc},
   arm:(S,s)=>{if(one&&s<0)return free?free(S,s,H,pitch):{...handOnHip(H,s,pitch-3*j+(b.pitch||0))};const g=G(r,x,s,S);g.x*=s;const pl=V(...pole).add(V(...(b.pole||[0,0,0])));pl.x*=s;const o={G:g,k:V(k[0]*s,k[1],k[2]),pole:pl};if(arm)Object.assign(o,arm(o,S,s,r,x,j));return j0?VA.curlUp(o,s,j,V(...j0),.45):o},leg:leg||split(0,{up:b.up||0})});after(r,M)}})}
// ---- lying flys. b: bench frame from onBench, or {P,pt,floor:1}. th: arm angles from the chest normal
export function flyX({b,inc=0,up=42,th=[3,91],bend=25,badBend=70,one=false,other=null,mis=()=>({}),leg,neck=-19,head=7,sec=[],nk=16,...ex}){const d=one?[dumbbell()]:[dumbbell(),dumbbell()];if(one)redArm(1);
 start({primary:'chest',secondary:sec,first:'lower',setup:{cam:ex.cam2},follow:0,...ex,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set,L=VA.lie(j,b.P,b.pt,{inc,up,neck:nk}),m=mis(x,r);
  const P={pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,twist:m.twist||0,roll:m.roll||0,neck:neck+L.nk,head,clav:{e:-3,p:lerp(0,-8,r)+(m.p||0)},arm:(S,s)=>one&&s<0?other(S,s,j,L):VA.up(flyArm(S,s,b.pt,typeof th==='function'?th(S,r):lerp(...th,r)+(m.th||0),bend+badBend*x*(m.nb?0:1),.12),S,s,L.sp,j,{x:1.9,f:2.1,k:V(0,1,0)}),leg};
  pose(P);if(one)pose(P);['L','R'].slice(0,d.length).forEach((k,i)=>along(d[i],out[k].G,out[k].k))}})}
export const onBelly=(S,s,j,L)=>{const q=(x,u,f)=>V(x,u,f).applyAxisAngle(X1,L.pitch*D);return {G:q(-.62,1.95,1.32).add(L.pelvis),f:q(.93,-.2,.12),k:q(.2,.95,.1),pole:q(-1,-.35,-.45),curl:.12,gp:.12}};
import {ring} from './_wA.js';
import {lowPulley,bigPlate,liveFeet,footShadows} from './_wF.js';
import {clamp as clampW} from '../kit.js';
export {ring,lowPulley,bigPlate,liveFeet,footShadows};
// smooth curve through [t,v] points
export const keys=(t,K)=>{let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const g=n=>K[Math.max(0,Math.min(K.length-1,n))],a=g(i),b=g(i+1),h=b[0]-a[0],u=clampW((t-a[0])/h),m=n=>{const p=g(n-1),q=g(n+1);return n<=0||n>=K.length-1?0:(q[1]-p[1])/(q[0]-p[0])},m0=m(i)*h,m1=m(i+1)*h;return (2*u**3-3*u*u+1)*a[1]+(u**3-2*u*u+u)*m0+(3*u*u-2*u**3)*b[1]+(u**3-u*u)*m1};
// medicine ball
export function medBall(R=1.15){const b=add(new THREE.SphereGeometry(R,56,40),new THREE.MeshStandardMaterial({color:'#4a463f',roughness:.8}));for(const a of [0,1]){const s=new THREE.Mesh(new THREE.TorusGeometry(R*.995,.035,10,72),dark);if(a)s.rotation.y=Math.PI/2;b.add(s)}b.R=R;return b}
// soft round shadow under a flying ball
export function ballShadow(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'rgba(0,0,0,.75)');q.addColorStop(.4,'rgba(0,0,0,.45)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,128,128);
 const fl=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'),m=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(4,4),m);let k=1;o.rotation.x=-Math.PI/2;o.userData.nofit=true;o.onBeforeRender=()=>{m.opacity=fl.material.opacity*k};scene.add(o);
 return b=>{const h=Math.max(0,b.position.y-b.R);k=1/(1+.55*h)**1.2;o.position.set(b.position.x,.014,b.position.z)}}
// both hands on the ball at C: behind it (back 1) or on its sides (back 0)
export const ballArm=(C,R,back,poleY=-1,up=.35)=>(S,s)=>{const f=C.clone().sub(S).normalize(),n=V(s*lerp(1,.62,back),0,0).addScaledVector(f,-.62*back);n.y+=-.12*back;const ff=f.clone().add(V(0,up*back,0));n.normalize();ff.addScaledVector(n,-ff.dot(n)).normalize();const pm=n.clone().negate();return {G:C.clone().addScaledVector(n,R-.26).addScaledVector(ff,.1),f:ff,k:thumb(ff,pm,s),pole:V(.9*s,poleY,-.2),curl:.28}};
