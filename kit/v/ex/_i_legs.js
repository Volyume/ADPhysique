// second round, legs: shared pieces
import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,box,add,rod,link,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi,keys,toe,side,relaxed,rackArm,barOnBack,pitchFor,at,dirOf,LEN,footShadows,backBar,stepK,liveFeet,redSide,stance,slouch,upFault,midFault,startFault,M0} from './_c_squat_hinge.js';
export * from './_c_squat_hinge.js';
export const X=V(1,0,0),Y=V(0,1,0),bandM=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
export const group=(p,parent=scene)=>{const g=new THREE.Group();if(p)g.position.copy(p);parent.add(g);return g};
export const bx=(w,h,d,m,x,y,z,parent,r)=>add(box(w,h,d,r??Math.min(.1,w/3,h/3,d/3)),m,V(x,y,z),parent);
export const pad=(w,h,d,x,y,z,parent)=>add(box(w,h,d,Math.min(w,h,d)*.42),vinyl(),V(x,y,z),parent);
export const cyl=(r,l,m,parent,p)=>{const o=add(new THREE.CylinderGeometry(r,r,l,48),m,p,parent);o.rotation.z=Math.PI/2;return o};
export const fk=(H,s,th,kn,ab=0,pf=0)=>{const R=rot(V(0,0,1),s*ab),d=a=>V(0,-Math.cos(a*D),Math.sin(a*D)).applyQuaternion(R),K=H.clone().addScaledVector(d(th),DIM.LT),A=K.clone().addScaledVector(d(th-kn),DIM.LS-.01);
 return {A,pole:V(0,Math.sin(th*D),Math.cos(th*D)).applyQuaternion(R),foot:R.multiply(rot(X,-(th-kn)+pf)),K}};
// ---- deadlifts from the floor: H [[r,y,z]..], p [[r,deg]..], gz [[r,z]..]; straight arms set the bar height ----
export function pull(bar,{H,p,gz,gx,x,yaw,pole,flt=null}){let dy=0;const f=(r0,m=M0,lift)=>{const q0=1-m.set,w=m.bad,r=q0>0?1-ss(.05,.95,m.set):r0,F=(w&&flt)||{y:0,z:0,p:0,spine:0,bar:0},w1=w*(1-ss(.5,1,r));if(w&&flt&&lift===undefined){const c=2.25+.7*(f(r0)-2.25);let e=0,y=0;for(let i=0;i<5;i++){y=f(r0,m,e);if(y>=c-.004)break;e+=c-y}return y}let gy=0;const pt=keys(r,p)+F.p*w,z=keys(r,gz)+F.bar*w,q=1-ss(0,.4,r);
  pose({pelvis:V(0,keys(r,H.map(a=>[a[0],a[1]]))+dy*(1-clamp(r/.4))+F.y*w1+(lift||0),keys(r,H.map(a=>[a[0],a[2]]))+F.z*w1),pitch:pt,spine:F.spine*w,neck:-pt*.22+.2*F.spine*w,head:-pt*.12,clav:{e:-4,p:3+.2*F.spine*w},
   arm:(S,s)=>{gy=S.y-Math.sqrt(LEN*LEN-(S.z-z)**2-(gx-Math.abs(S.x))**2);return {G:V(gx*s,gy,z),k:V(-s,0,0),pole:V(.3*s,0,-1),curl:q0>0?lerp(1,.25,ss(0,.12,r)):1}},
   leg:(h,s)=>({A:V(x*s,.71,0),pole:V(pole*s,.05,1),foot:rot(Y,yaw*s)})});if(q0>0)bar.position.set(0,2.25,keys(0,gz));else bar.position.set(0,gy,z);return gy};
 for(let i=0;i<8;i++)dy+=2.25-f(0);return f}
// ---- Smith machine: bar on two vertical rails at z BZ; frame on the dir side ----
export function smith(BZ,dir=1,{plates=[[2.25,.42]],TOP=19.5}={}){const X0=5.3,bar=barbell({plates,half:8.6,grip:6.3}),u=BZ+dir*1.62;
 for(const s of [1,-1]){add(box(.75,1.5,.75),dark,V(X0*s,0,0),bar);rod(V(X0*s,.5,BZ),V(X0*s,TOP,BZ),.17,chrome);add(box(.65,TOP,.8),steel,V(X0*s,TOP/2,u));add(box(.8,.5,7.4),steel,V(X0*s,.26,BZ-dir*.78));add(box(.65,.5,2.6),steel,V(X0*s,TOP,BZ+dir*.72));
  for(let i=0;i<7;i++)rod(V(X0*s,4+i*1.9,u-dir*.35),V(X0*s,4+i*1.9,BZ+dir*.82),.1,chrome)}
 add(box(2*X0,.5,.6),steel,V(0,TOP,u));add(box(2*X0,.5,.6),steel,V(0,.26,u+dir*.9));
 return {bar,rects:[[X0,BZ-dir*.78,.8,7.4],[-X0,BZ-dir*.78,.8,7.4],[0,u+dir*.9,10.6,.6]]}}
// ---- 45 degree leg press; b: feet along the plate (up +), x: foot spacing, single: left leg only ----
export function legPress(r0,{b=-.25,x=1.75,yaw=7,trav=[7.45,4.15],single=false,bf=b,...ex}){const c=Math.SQRT1_2,d=V(0,c,c),n=V(0,c,-c),Hy=3.35,sled=group(),P=(x,a,b)=>V(x,0,0).addScaledVector(d,a).addScaledVector(n,b);
 const S=(w,h,t,x,a,b,m,rr)=>{const o=add(box(w,h,t,rr),m,P(x,a,b),sled);o.quaternion.copy(rot(X,-45));return o};
 S(6.4,5.8,.35,0,.2,.7,steel,.1);for(let i=0;i<8;i++)S(5.8,.12,.42,0,.19,-1.8+i*.72,dark,.04);
 for(const s of [1,-1]){S(.5,1.0,3.4,2.95*s,1.9,-2.6,steel);rod(P(2.4*s,3.1,.4),P(4.7*s,3.1,.4),.2,chrome,sled);S(.45,4.0,.45,2.6*s,3.1,-1.0,steel);S(.45,.45,3.2,2.6*s,1.6,2.2,steel);
  for(let i=0;i<(single?1:2);i++){cyl(1.8,.4,plate,sled,P((3.35+i*.46)*s,3.1,.4));cyl(1.5,.44,dark,sled,P((3.35+i*.46)*s,3.1,.4))}}
 const rail=a=>V(0,Hy,.2).addScaledVector(d,a).addScaledVector(n,-3.0);
 for(const s of [1,-1]){const a=rail(1.1),e=rail(13.2);a.x=e.x=2.95*s;rod(a,e,.2,chrome);const f=e.clone();f.y=.3;rod(e,f,.28,steel);rod(V(2.95*s,.3,-3.4),V(2.95*s,.3,e.z),.28,steel);const lo=a.clone();lo.y=.3;rod(a,lo,.24,steel)}
 {const e=rail(13.2);rod(V(-2.95,e.y,e.z),V(2.95,e.y,e.z),.24,steel);rod(V(-2.95,.3,e.z),V(2.95,.3,e.z),.28,steel);rod(V(-2.95,.3,-3.4),V(2.95,.3,-3.4),.28,steel)}
 const REC=-52,q=rot(X,REC),bd=V(0,1,0).applyQuaternion(q),bn=V(0,0,1).applyQuaternion(q),back=pad(3.1,7.6,.6,0,0,0);back.quaternion.copy(q);back.position.copy(V(0,Hy,0)).addScaledVector(bd,3.6).addScaledVector(bn,-1.46);
 const seat=pad(3.1,2.6,.6,0,2.05,.35);seat.quaternion.copy(rot(X,-72));rod(V(0,.3,-3.4),V(0,Hy,0).addScaledVector(bd,5.2).addScaledVector(bn,-1.8),.28,steel);rod(V(0,.3,.2),V(0,1.75,.3),.35,steel);rod(V(0,.3,-3.4),V(0,.3,2),.3,steel);
 const grips=[1,-1].map(()=>link(.17,dark));[1,-1].map(s=>rod(V(1.2*s,1.95,-.1),V(2.75*s,2.3,-.35),.15,steel));const base=rot(X,-135);
 start({first:'lower',cam:[34,13,9],cam2:[-30,17,14],setup:{cam:[34,13,9]},rects:[[2.95,3.2,.5,13.5],[-2.95,3.2,.5,13.5],[0,-.8,.6,5.5]],...ex,update(r,m){const w=m.bad,Q_=1-m.set,t=lerp(...trav,r),tw=single?w:0,lo=single?0:w;
  pose({pelvis:V(-.25*tw,Hy+.25*tw,.3*tw),yaw:-24*tw,roll:16*tw,twist:24*tw,pitch:REC+27*Q_,spine:8*Q_,neck:16-8*Q_,head:8,clav:{e:-2},arm:(S,s)=>({G:V(2.75*s,2.55,-1.0),f:V(0,-1,.25),k:V(0,.25,1),pole:V(.8*s,-.2,-1)}),
   leg:(H,s)=>single&&s<0?(()=>{const A=V(-1.6,.71,2.5),p=V(-.12,1,.6),f=rot(Y,-6);if(!Q_)return {A,pole:p,foot:f};const k=1-ss(.3,1,m.set);return {A:A.lerp(V(-.95,Hy,0).addScaledVector(d,t).addScaledVector(n,b),k).add(V(-.5*Math.sin(Math.PI*k),0,-.6*Math.sin(Math.PI*k))),pole:p.lerp(V(-.1,1,-.7),k),foot:f.slerp(base,k)}})():{A:(()=>{const g=single?{k:1,y:0}:stepK(m.set,s,[[.35,.65],[.65,.95]],.4);return V(x*s,Hy,0).addScaledVector(d,t-g.y).addScaledVector(n,lerp(-.35,lerp(b,bf,lo),g.k))})(),pole:V((single?.02:.32)*s,1,-.7),foot:base.clone().multiply(rot(Y,s*yaw))}});
  ['L','R'].forEach((k,i)=>{const o=out[k];grips[i].set(o.G.clone().addScaledVector(o.k,-.75),o.G.clone().addScaledVector(o.k,.75))});
  sled.position.copy(V(0,Hy,0).addScaledVector(d,t+.71+.16).addScaledVector(n,.30))}})}
// forward lunge that starts and ends standing, optional dumbbells
export const hang=(S,s)=>side(S,s,10,{zf:.03,soft:.12});
// upright post on a plate to hold for balance; grip(y) gives the right (or left) hand on it
export function post(x,z,h=13){rod(V(x,.2,z),V(x,h,z),.2,steel);add(new THREE.SphereGeometry(.2,20,14),steel,V(x,h,z));add(new THREE.CylinderGeometry(1.05,1.1,.28,48),dark,V(x,.14,z));return {rects:[[x,z,2.0,2.0]],grip:y=>(S,s)=>({G:V(x,y,z),f:V(-.12*s,.05,1),k:V(0,1,0),pole:V(s,-1,-.4)})}}
// step onto a box with the left foot, stand up, right foot follows; the same way back down
export const BOX={h:4.0,z:2.55,d:4.4,zf:3.75};
export function upPhase(t){t-=.1;if(t<=0)return 0;const e=x=>x*x*(3-2*x)*.45+x*.55;if(t<2.1)return e(t/2.1)*ss(0,.25,t)**.6;if(t<2.3)return 1;if(t<4.6){const u=1-(t-2.3)/2.3;return e(u)*ss(0,.25,4.6-t)**.6}return 0}
const flo=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');let first=1;
// push off the back foot (two bounces), put right, then the full step
export const pushFault=u=>{const e=x=>x*x*(3-2*x)*.5+x*.5;return u<.18?[.46*ss(0,.18,u),0,1]:u<.24?[.46,ss(.18,.24,u),1]:u<.38?[.46,1-.55*Math.sin(Math.PI*2*(u-.24)/.14)**2,1]:u<.48?[.46,1-ss(.39,.48,u),1]:u<.69?[lerp(.46,1,ss(.49,.69,u)*.5+e((u-.48)/.21)*.5),0,1]:u<.71?[1,0,1]:u<.985?[1-(e((u-.71)/.275)*.6+ss(.71,.985,u)*.4),0,1]:[0,0,1]};
export function stepUp(r,arm,m=M0){const w=m.bad,Qs=1-m.set,sl=slouch(Qs);if(first){first=0;r=1} // first call is only for the baked shadow: feet off the floor, their shadows move with them below
 const T=BOX.h+.71,zf=BOX.zf,x=1.05;
 const H=V(keys(r,[[0,0],[.3,-.25],[.5,.25],[.8,.3],[1,0]]),keys(r,[[0,8.52],[.15,8.48],[.36,8.42],[.5,9.1],[.8,12.3],[1,12.52]]),keys(r,[[0,-.05],[.15,-.1],[.36,.75],[.5,1.35],[.8,3.45],[1,3.7]])),p=keys(r,[[0,1],[.2,4],[.42,24],[.62,18],[.85,4],[1,1]])+9*w+sl.pitch;if(w){H.y-=.95*w;H.z-=.75*w}const ap=s=>{const k=stepK(m.set,s,[[.1,.5],[.5,.9]],.35);return {z:-1.7*(1-k.k),y:k.y}};if(Qs){H.z+=(ap(1).z+ap(-1).z)/2;H.y-=.08*Math.sin(Math.PI*Qs)}
 const L=()=>({A:V(x,keys(r,[[0,.71],[.13,3.6],[.24,5.65],[.36,T]]),keys(r,[[0,0],[.13,-.5],[.24,1.9],[.36,zf]])),foot:rot(Y,5).multiply(rot(X,keys(Math.min(r,.36),[[0,0],[.07,13],[.15,-7],[.28,-7],[.36,0]]))),pole:V(.08,.2,1)});
 const R=()=>{const lift=.5;if(r<=lift)return {...toe(V(-x,.71,0),-1,keys(r,[[0,0],[.28,2],[lift,48]])+12*w,-5),pole:V(-.06,.1,1)};const f=toe(V(-x,.71,0),-1,48,-5),u=(r-lift)/(1-lift),q=lerp(48,0,ss(.55,1,u));toe(V(0,0,0),-1,48*(1-ss(0,.3,u)));
  return {A:V(-x,keys(u,[[0,f.A.y],[.35,4.1],[.62,6.3],[.8,6.25],[1,T]]),keys(u,[[0,f.A.z],[.35,-.15],[.62,1.35],[.8,2.8],[1,zf]])),foot:rot(Y,-5).multiply(rot(X,q)),pole:V(-.06,.2,1)}};
 pose({pelvis:H,pitch:p,spine:sl.spine,neck:-p*.35+sl.neck,head:-p*.2+sl.head,clav:{p:sl.p},arm,leg:(h,s)=>{const o=s>0?L():R();if(Qs){const a=ap(s);o.A.z+=a.z;o.A.y+=a.y}return o}});footShadows();flo.visible=true}
export function boxRig(){const {h,z,d}=BOX;const m=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9});add(box(5.2,h-.18,d,.08),m,V(0,(h-.18)/2,z+d/2));add(box(5.3,.2,d+.1,.06),dark,V(0,h-.1,z+d/2));for(const s of [1,-1])add(box(.06,.45,1.2,.02),dark,V(2.6*s,h*.68,z+d/2));return [[0,z+d/2,5.2,d]]}
