// shared pieces for group wG: rows, pull-up variants, levers, deadlift variants, pulls, muscle-ups
import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,tower,pulley,link,box,add,rod,steel,chrome,dark,plate,vinyl,out,THREE,scene,along,DIM,tube,disc,stackPlates,dhandle,trunk,front,reach,lap,keys,LEN,M0,kp,BM,hipAt} from './_wA.js';
export * from './_wA.js';
const X=V(1,0,0),Y=V(0,1,0);
// low bench with foot plates, cable from a pulley at height PY (x = PX). returns {tw,P,leg,rects}
export function rowStationAt({PY=15.6,PX=0,h=19}={}){const ZT=11.6,tw=tower({x:PX,z:ZT,h,travel:4.4}),PZ=10.0;
 add(box(2.9,.6,6.2,.26),vinyl(),V(0,3.1,-.1));add(box(.8,.5,11.6),steel,V(0,2.45,4.6));add(box(.7,2.3,.7),steel,V(0,1.3,-1.6));add(box(3.6,.45,.8),steel,V(0,.25,-1.6));add(box(.7,.45,ZT+1),steel,V(0,.25,4.9));add(box(.7,2.3,.7),steel,V(0,1.3,6.6));
 pulley(V(PX,PY,PZ));for(const s of [1,-1])add(box(.12,.9,1.5),steel,V(PX+.3*s,PY,PZ+.4));add(box(1.1,1.1,.5),steel,V(PX,PY,ZT-.6));
 const foot=rot(X,-62),fn=V(0,-1,0).applyQuaternion(foot),A0=s=>V(1.55*s,3.75,7.1);
 for(const s of [1,-1]){const o=add(box(1.9,3.6,.25,.08),steel,A0(s).add(V(0,.75,.4)).addScaledVector(fn,.5));o.quaternion.copy(rot(X,28));rod(V(1.55*s,3.4,7.9),V(.2*s,2.5,8.3),.2,steel)}
 return {tw,P:V(PX,PY-.42,PZ-.1),leg:(H,s)=>({A:A0(s),pole:V(.1*s,1,.2),foot}),rects:[[PX,ZT,5.3,1.2],[0,-1.6,3.6,.8],[0,4.9,.7,12]]}}
// hex bar. origin = middle between the handles; the sleeves run dh below it. open: no rear part, so the frame clears the thighs
export const HX=3.1;
export function hexbar({dh=.85,open=false,plates=[[2.25,.42],[2.25,.42]]}={}){const g=new THREE.Group();scene.add(g);const y=-dh,r=.17;
 const F=[V(-4.4,y,0),V(-1.9,y,2.9),V(1.9,y,2.9),V(4.4,y,0)],R=[V(4.4,y,0),V(1.9,y,-2.9),V(-1.9,y,-2.9),V(-4.4,y,0)];tube(F,r,steel,g);if(!open)tube(R,r,steel,g);
 for(const s of [1,-1]){add(new THREE.SphereGeometry(r,16,12),steel,V(4.4*s,y,0),g);rod(V(4.4*s,y,0),V(5.0*s,y,0),.2,steel,g);
  const zf=(4.4-HX)/2.5*2.9,zb=open?-1.15:-zf;if(open){tube([V(4.4*s,y,0),V(4.4*s,y,-1.15),V(HX*s,y,-1.15)],r,steel,g)}
  if(dh>.1)rod(V(HX*s,y,zb),V(HX*s,y,zf),r,steel,g);const h1=Math.min(zf,1.15),h0=Math.max(zb,-1.15);if(dh>.1){rod(V(HX*s,y,h1),V(HX*s,0,h1-.2),.13,steel,g);rod(V(HX*s,y,h0),V(HX*s,0,h0+.2),.13,steel,g)}
  rod(V(HX*s,0,-.95),V(HX*s,0,.95),.165,dark,g);
  disc(.36,.16,steel,V(5.05*s,y,0),g);rod(V(5.0*s,y,0),V(8.2*s,y,0),.26,chrome,g);let x=5.15;for(const [R_,w] of plates){disc(R_,w,plate,V(s*(x+w/2),y,0),g);disc(R_*.86,w+.05,dark,V(s*(x+w/2),y,0),g);disc(R_*.34,w+.09,plate,V(s*(x+w/2),y,0),g);x+=w+.05}disc(.34,.3,steel,V(s*(x+.17),y,0),g)}
 return g}
// deadlift with free grip: like pullW of _wA, plus the thumb direction k(s), elbow pole and the foot height fy
export function pullG(bar,{H,p,gz,gx=2.45,x=1.1,yaw=8,pole=.08,y0=2.25,fy=0,k=s=>V(-s,0,0),flt=null,ce=-4,after}){let dy=0;const AY=.71+fy,f=(r0,m=M0,lift)=>{const q0=1-m.set,w=m.bad,r=q0>0?1-ss(.05,.95,m.set):r0,F={y:0,z:0,p:0,spine:0,bar:0,ce:0,cp:0,...((w&&flt)||{})},w1=w*(1-ss(.5,1,r));
  if(w&&flt&&lift===undefined){const c=y0+.7*(f(r0)-y0);let e=0,y=0;for(let i=0;i<7;i++){y=f(r0,m,e);if(y>=c-.004)break;e+=c-y}return y}
  let gy=0;const pt=keys(r,p)+F.p*w1,z=keys(r,gz)+F.bar*w1,pz=keys(r,H.map(a=>[a[0],a[2]]))+F.z*w1;let py=keys(r,H.map(a=>[a[0],a[1]]))+dy*(1-clamp(r/.4))+F.y*w1+(lift||0);if(w)py=Math.min(py,AY+Math.sqrt(7.9**2-pz*pz));
  pose({pelvis:V(0,py,pz),pitch:pt,spine:F.spine*w1,neck:-pt*.22+.2*F.spine*w1,head:-pt*.12,clav:{e:ce+F.ce*w1,p:3+.2*F.spine*w1+F.cp*w1},
   arm:(S,s)=>{gy=S.y-Math.sqrt(LEN*LEN-(S.z-z)**2-(gx-Math.abs(S.x))**2);return {G:V(gx*s,gy,z),k:k(s),pole:V(.3*s,0,-1),curl:q0>0?lerp(1,.25,ss(0,.12,r)):1}},
   leg:(h,s)=>({A:V(x*s,AY,0),pole:V(pole*s,.05,1),foot:rot(Y,yaw*s)})});if(q0>0)bar.position.set(0,y0,keys(0,gz));else bar.position.set(0,gy,z);after?.(r,m);return gy};
 for(let i=0;i<8;i++)dy+=y0-f(0);return f}
// frame, straps and body line for leaning rows. The body turns about the heels like a plank
export const uT=t=>V(0,Math.sin(t),-Math.cos(t)),nT=t=>V(0,Math.cos(t),Math.sin(t));
// point at distance L from S and R from P, on the side of pref
export function meet(S,L,P,R,pref){const n=P.clone().sub(S),d=n.length();n.multiplyScalar(1/d);const a=clamp((d*d+L*L-R*R)/(2*d),-L,L),h=Math.sqrt(Math.max(0,L*L-a*a)),u=pref.clone().addScaledVector(n,-pref.dot(n)).normalize();return S.clone().addScaledVector(n,a).addScaledVector(u,h)}
// both hands row on straps from an overhead bar. AY null = heels on the floor, else ankle height on a box
export function strapFrame({y=20.6,z=3.2,x=6.4,x1=1.2}={}){add(box(.7,y+1.0,.7),steel,V(-x,(y+1)/2,z));add(box(x+x1,.6,.6),steel,V((x1-x)/2,y+.6,z));add(box(.8,.45,7),steel,V(-x,.24,z));add(box(3.4,.45,.8),steel,V(-x+1.2,.24,z));rod(V(-x,y-2.6,z),V(-x+3,y+.5,z),.2,steel);return [[-x,z,.8,7],[1.2-x,z,3.4,.8]]}
import {trxHandles} from './_wC.js';
import {footBench} from './_wA.js';
export function trxRow({AY=null,t0=42,cam,cam2,scam,fcam,z=2.6,AZ=1.4,yb=20.6}={}){const an=V(0,yb,z),h=trxHandles(an),L=13.33,rects=strapFrame({y:yb,z});
 const ft=t=>(90-t/D)*.8,ank=t=>{if(AY!=null)return V(0,AY,AZ_);const f=ft(t)*D;return V(0,.71*Math.cos(f)+.62*Math.sin(f)-.02,AZ)};let AZ_=AZ;
 const S0=(()=>{const t=t0*D;if(AY!=null){AZ_=z+L*Math.cos(t)-.2}return ank(t).addScaledVector(uT(t),L)})();if(AY!=null)rects.push(...footBench(AY-.8,AZ_-.1));
 const T0=t0*D,G0=S0.clone().addScaledVector(an.clone().sub(S0).normalize(),5.55).setX(.95),SL=G0.distanceTo(an),hand=t=>ank(t).addScaledVector(uT(t),11.7).addScaledVector(nT(t),.95).setX(2.1);let t1=T0;for(let i=0;i<4000&&hand(t1).distanceTo(an)>SL;i++)t1+=.0004;
 const d0=G0.clone().sub(an).normalize(),d1=hand(t1).sub(an).normalize();
 start({primary:'back',secondary:['biceps'],cam,cam2,setup:{cam:scam||[34,5,2]},fault:{red:['hips','lower_back'],...(fcam?{cam:fcam}:{})},rects,update(r,m){const b=m.bad,q=1-m.set,up=AY==null?.30*q:0,t=lerp(T0,t1,r)+up,A=ank(t),sg=(13*b+(AY!=null?9*q:0))*D,H=A.clone().addScaledVector(uT(t-sg),7.94),tu=t+(14*b+(AY!=null?11*q:0))*D;
  let G=an.clone().addScaledVector(d0.clone().lerp(d1,r).normalize(),SL);
  pose({pelvis:H,pitch:-(90-tu/D),spine:0,neck:7+6*b,head:3,clav:{e:lerp(2,-3,r),p:lerp(8,-13,r)},
   arm:(S,s)=>{let g=V(G.x*s,G.y,G.z);if(up){const e=S.clone().add(V(0,-1.2,3.6)).setX(.95*s),d=e.sub(an);g=an.clone().addScaledVector(d.normalize(),SL).lerp(g,1-ss(0,.3,q))}return {G:g,k:V(-1*s,.12,0).lerp(V(-.15*s,1,-.25),ss(0,.9,r)),pole:V(lerp(.8,.3,r)*s,-1,lerp(-.1,-.5,r))}},
   leg:(h_,s)=>({A:V(.95*s,A.y,A.z),pole:V(.05*s,1,.4),foot:rot(X,-ft(t))})});
  h.forEach((o,i)=>o.set(out[i?'R':'L']))}})}
import {thumbOf,pullstation,pu,curlOf,ring} from './_wA.js';
import {fk as legFK} from './_f_glutes_core_neck.js';
export {legFK,trxHandles};
// one repetition from t0: up, hold, down
export const oneRep=(t,a,b,up=.95,h=.15)=>t<a?0:t<a+up?ss(a,a+up,t):t<a+up+h?1:t<b?1-ss(a+up+h,b,t):0;
// rep to the left, then to the right
export const bothSides=t=>oneRep(t,.05,2.3)-oneRep(t,2.4,4.66);
// mistake on the way to one side, back down, then a clean rep to the same side
export const sideFault=u=>u<.53?[u<.20?ss(0,.20,u):u<.32?1:1-ss(.32,.50,u),ss(.04,.18,u)*(1-ss(.38,.50,u)),1]:[u<.72?ss(.54,.72,u):u<.77?1:1-ss(.77,.985,u),0,0];
// straight arm that lies out over the bar: hand rolls from under the bar (w 0) onto the top of it (w 1)
export function overHand(S,s,G,w){const f0=G.clone().sub(S).normalize(),f1=V(.94*s,-.08,.33).normalize(),f=f0.lerp(f1,w).normalize(),k=V(-s,0,0).lerp(thumbOf(f1,V(0,-1,0),s),w).normalize();return {G,f,k,curl:lerp(1,.55,w),pole:V(.2*s,-.9,-.6)}}
// pull-up towards one hand: d = side of the bent arm, r height, the other arm keeps its full length. b = that arm bends as well
export const ARM=DIM.LUP+DIM.LF;
export function archer(r,d,{y=21.6,gx=4.9,m=M0,b=0,cx=1,mod,top=0}={}){const w=ss(.15,.95,r)*(1-.85*b);let x=d*2.6*r;for(let i=0;i<(m.set<1?1:7);i++){pu(r,{y,m:{set:m.set,bad:0,f:0},bot:.55,top,mod:(P,c)=>{P.pelvis.x=x*cx;P.pelvis.y-=.35*r;P.roll=-d*5*w;P.neck+=2*r;P.head+=2*r;P.clav={L:{e:lerp(17,d>0?-3:9,r),p:lerp(0,-6,r)},R:{e:lerp(17,d<0?-3:9,r),p:lerp(0,-6,r)}};if(mod)mod(P,c)},
   arm:(S,s,{g})=>{const G=V(gx*s,y-2.4*g,.5*g);if(s===d||r===0)return {G,pole:V(1.0*s,-.9,lerp(.25,-.2,r))};const o=overHand(S,s,G,w);if(b)o.pole.lerp(V(.6*s,-1,-.1),b);return o}});
  if(r<.001)break;const o=out[d>0?'R':'L'],e=o.S.distanceTo(o.W0||o.W),far=(()=>{const h=overHand(o.S,-d,V(-gx*d,y,0),w),kk=h.k.clone().addScaledVector(h.f,-h.k.dot(h.f)).normalize(),pm=h.f.clone().cross(kk).multiplyScalar(-d);return h.G.clone().addScaledVector(h.f,-DIM.GR).addScaledVector(pm,-DIM.GP).distanceTo(o.S)})();x-=d*(far-(ARM-.05))/Math.max(.5,Math.abs(o.S.x+gx*d)/ARM)*(1)}
 if(b>0){const x1=lerp(x,d*.9*r,b);pu(r,{y,m,bot:.55,mod:P=>{P.pelvis.x=x1;P.pelvis.y-=.35*r;P.roll=-d*5*w;P.clav={e:lerp(17,-1,r),p:lerp(0,-6,r)};if(mod)mod(P,{})},arm:(S,s)=>{const G=V(gx*s,y,0);if(s===d)return {G,pole:V(1.0*s,-.9,-.2)};const o=overHand(S,s,G,w);o.pole.lerp(V(.6*s,-1,-.1),b);return o}})}
 return x}
// hang with straight arms from a bar or rings at height y: a = arm angle (deg, + body behind the bar), pt pitch, sp spine. th/kn legs
export function lever({y=21.6,gx=2.3,a=0,pt=0,sp=0,th=0,kn=0,pf=30,ab=0,neck=0,head=0,ce=14,cp=0,k,G,curl=1,L=LEN-.03,pole,leg}){const R=Math.sqrt(L*L-(gx-2.17)**2),T=V(0,y-R*Math.cos(a*D),-R*Math.sin(a*D));let H=T.clone().add(V(0,-5.4*Math.cos(pt*D),-5.4*Math.sin(pt*D)));const q=rot(X,pt+sp);
 const P={pitch:pt,spine:sp,neck,head,clav:{e:ce,p:cp},arm:(S,s)=>({G:G?G(s):V(gx*s,y,0),k:k?k(s):V(-s,0,0),curl,pole:(pole?V(pole[0]*s,pole[1],pole[2]):V(.8*s,0,-.6)).applyQuaternion(q)}),leg:leg||((h,s)=>{const o=legFK(V(0,0,0),s,th,kn,ab,pf),Q_=rot(X,pt);return {A:o.A.applyQuaternion(Q_).add(h),pole:(th>60?o.K.clone().normalize():o.pole).applyQuaternion(Q_),foot:Q_.clone().multiply(o.foot)}})};
 for(let i=0;i<4;i++){pose({...P,pelvis:H});const M=out.L.S.clone().add(out.R.S).multiplyScalar(.5);H=H.clone().add(T.clone().sub(M).setX(0))}pose({...P,pelvis:H});return H}
// slow move into a hold, two small breaths, back
export const holdPhase=(t1=1.35,t2=3.3)=>t=>t<.05||t>=4.68?0:t<t1?ss(.05,t1,t):t<t2?1-.012*(1-Math.cos((t-t1)/(t2-t1)*4*Math.PI)):1-ss(t2,4.68,t);
import {toe} from './_c_squat_hinge.js';
import {handOnHip,tk} from './_f_glutes_core_neck.js';
import {landmine} from './_wC.js';
export {toe,handOnHip,tk,landmine};
export const kneel=x=>(H,s)=>({A:V((x??1.15)*s,.66,-DIM.LS+.03),pole:V(0,-1,.35),foot:rot(X,163)});
// one knee down (dn = side), other foot flat in front
export const halfKneel=dn=>{const q=toe(V(1.05,.71,0),1,74,2),zr=-4.3-q.A.z;return (H,s)=>s===dn?{...toe(V(1.05*s,.71,zr),s,74,2),pole:V(0,-.4,1)}:{A:V(1.35*s,.71,3.55),pole:V(.1*s,1,.6),foot:rot(Y,4*s)}};
// cable tower in front with a pulley at height PY
export function frontTower({PY=2.2,PX=0,ZT=12.6,h=16,travel=4.6}={}){const tw=tower({x:PX,z:ZT,h,travel}),PZ=ZT-1.4;pulley(V(PX,PY,PZ));for(const s of [1,-1])add(box(.12,1.0,1.3),steel,V(PX+.28*s,PY,PZ+.45));add(box(1.1,.9,.5),steel,V(PX,PY,ZT-.6));add(box(4.4,.5,3.0),steel,V(PX,.26,ZT-.6));return {tw,P:V(PX,PY+(PY<8?.42:-.42),PZ-.1),rects:[[PX,ZT-.6,5.3,3]]}}
import {hipIK} from './_f_glutes_core_neck.js';
import {hold0,rest} from './_wA.js';
export {hipIK};
// one-arm row beside a landmine bar that lies out to the side
export function meadows(){const L=9.6,PV_=V(12.0,.75,2.6),bar=new THREE.Group();bar.position.copy(PV_);scene.add(bar);
 add(box(2.2,.3,2.8),steel,V(PV_.x,.15,PV_.z));for(const s of [1,-1])add(box(.8,1.0,.22),steel,V(PV_.x,.7,PV_.z+.42*s));rod(V(PV_.x,PV_.y,PV_.z-.55),V(PV_.x,PV_.y,PV_.z+.55),.17,chrome);add(box(1.1,.55,.55),dark,V(-.35,0,0),bar);
 rod(V(-.6,0,0),V(-L+3.2,0,0),.15,chrome,bar);rod(V(-L+3.2,0,0),V(-L+2.95,0,0),.4,steel,bar);rod(V(-L+2.95,0,0),V(-L-.62,0,0),.25,chrome,bar);for(const [R,w,m] of [[1.35,.42,plate],[1.13,.47,dark],[.45,.5,plate]])for(const q of [0,.47,.94])disc(R,w,m,V(-L+2.6-q,0,0),bar);
 start({primary:'back',secondary:['biceps'],cam:[-20,17,-26],cam2:[17,9,-33],setup:{cam:[14,9,32]},fault:{red:['lower_back'],cam:[-13,15,-31]},rects:[[PV_.x,PV_.z,2.2,2.8]],update(r,m){const b=m.bad,q=1-m.set;
  const H=V(.05,7.3-1.0*q,-1.1),p=61+13*q-6*b,hj=H.clone().add(V(-.99,0,0)),K=hipIK(hj,V(-1.4,.71,2.2),V(-.1,0,1)),th=K.clone().sub(hj).normalize(),up=V(0,th.z,-th.y).normalize(),T0=K.clone().lerp(hj,.30).addScaledVector(up,.98);let k;
  pose({pelvis:H,pitch:p,twist:4*r+25*b,neck:-10,head:-7,clav:{L:{e:0,p:lerp(6,-12,r)},R:{e:2,p:3}},
   arm:(S,s)=>{if(s<0)return rest(T0,-1,V(.1,th.y,th.z).normalize(),V(-1,.15,-.5));
    const T=V(2.95,7.75,1.5),y0=S.y-5.6+.55*b;let G=V(2.45,y0,S.z-.1-.3*b).lerp(T,r);G.y+=2.3*b*r;G.z+=.25*4*r*(1-r);const d=G.clone().sub(PV_).normalize().multiplyScalar(L);G=PV_.clone().add(d);bar.quaternion.setFromUnitVectors(V(-1,0,0),d.clone().normalize());k=d.clone().normalize();return {G,k,pole:V(lerp(.4,1.0,r),lerp(.2,.75,r),-.75)}},
   leg:(h,s)=>s<0?{A:V(-1.4,.71,2.2),pole:V(-.1,0,1),foot:rot(Y,-6)}:{A:V(1.35,.71,-2.5),pole:V(.2,0,1),foot:rot(Y,16)}})}})}
// chin over the bar at height h (0..1), shifted x (-1..1) along it; the arm away from the shift straightens
export function typew(h,x,m,{y=21.6,gx=4.9}={}){const b=m.bad,d=x<0?-1:1,w=Math.abs(x);const go=(r,X_,W)=>pu(r,{y,m,bot:.55,mod:(P,{g})=>{P.pelvis.x=X_;P.pelvis.y-=.35*W;P.roll=-X_*1.7;P.clav={L:{e:lerp(17,X_>=0?-3:lerp(-3,9,W),r),p:lerp(0,-6,r)},R:{e:lerp(17,X_<=0?-3:lerp(-3,9,W),r),p:lerp(0,-6,r)}}},
  arm:(S,s,{g})=>{const G=V(gx*s,y-2.4*g,.5*g);if(s===d||W<.01)return {G,pole:V(1.0*s,-.9,lerp(.25,-.2,r))};const o=overHand(S,s,G,W*.999),f0=G.clone().sub(S).normalize(),c=clamp((ARM+DIM.GR-.1-G.distanceTo(S))/1.6);o.f.lerp(V(.2*s,.95,0),c*.8).normalize();o.pole.lerp(V(1.0*s,-.9,-.2),c);return o}});
 if(!X1_){let q=2.6;for(let i=0;i<9;i++){go(1,q,1);const o=out.R,H_=overHand(o.S,-1,V(-gx,y,0),1),kk=H_.k.clone().addScaledVector(H_.f,-H_.k.dot(H_.f)).normalize(),pm=H_.f.clone().cross(kk).multiplyScalar(-1),W_=H_.G.clone().addScaledVector(H_.f,-DIM.GR).addScaledVector(pm,-DIM.GP);q-=(W_.distanceTo(o.S)-(ARM-.05))}X1_=q}
 go(h*(1-.62*b),d*w*X1_*(1-.3*b),w*(1-.85*b))}
let X1_=0;
// renegade row on two hexagon dumbbells
import * as AP from './_a_press.js';
export function renegade(){const db=[dumbbell({r:.72,w:.85,h:1.35}),dumbbell({r:.72,w:.85,h:1.35})],B0=.63,SH=B0+5.82,toe_=V(0,.12,-7.4),PX=2.35;let Z=null;
 const body=(l,q,w=0,tw=0)=>{const o={toe:toe_,sh:SH,phi:62,sx:2.3,neck:-12,head:-8,clav:{L:{p:lerp(5,-10,l)},R:{p:lerp(5,-10,q)}},arm:(S,s)=>{const u=s>0?l:q,z=Z??S.z,E=S.clone().addScaledVector(trunk(52),-3.3).addScaledVector(front(52),.75);return {G:V(s*lerp(PX,2.95,u),lerp(B0,E.y,u),lerp(z,E.z,u)),k:V(-.1*s*u,0,1),pole:V(.28*s,lerp(.1,.8,u),-1)}}},g=AP.plank(o);
  if(w>0||tw>0){const pt=lerp(g.pt,40,w),H=g.P.clone().addScaledVector(trunk(g.pt),5.37).addScaledVector(trunk(pt),-5.37),A=o.arm,ro=36*tw*D,step=s=>{const e=s>0?ss(.5,1,w):ss(0,.55,w);return AP.toes(V(lerp(2.3,1.35,e)*s,toe_.y+.7*Math.sin(Math.PI*e),lerp(toe_.z,-3.2,e)),62,s)};
   for(let i=0;i<4;i++)for(const s of [1,-1]){const h=H.clone().add(V(.99*s*Math.cos(ro),.99*s*Math.sin(ro),0)),t=step(s).A,mx=DIM.LT+DIM.LS-.04,z=t.z+Math.sqrt(Math.max(0,mx*mx-(h.x-t.x)**2-(h.y-t.y)**2));if(h.z>z)H.z-=h.z-z}
   pose({pelvis:H,pitch:pt,roll:36*tw,neck:lerp(-12,-4,w),head:-8,clav:o.clav,arm:(S,s)=>{const a=A(S,s);if(s>0&&l>0)a.G.y+=1.0*tw;return a},leg:(h,s)=>({...step(s),pole:V(.05*s,-1,0)})})}};
 body(0,0);Z=out.L.S.z;const rp=(t,t0,u,h,d)=>ss(t0,t0+u,t)*(1-ss(t0+u+h,t0+u+h+d,t));
 start({primary:'back',secondary:['abs','biceps'],cam:[24,14,-18],cam2:[29,11,15],setup:{cam:[30,9,12]},fault:{red:['hips','lower_back'],cam:[20,15,-24]},samples:[0,.5,1,-.5,-1],views:[0,1,-1],rects:[[2.3,-7,.9,1],[-2.3,-7,.9,1]],
  phase:t=>t>=4.7?0:rp(t,.1,.85,.25,1.1)-rp(t,2.4,.85,.25,1.1),update(r,m){body(Math.max(0,r),Math.max(0,-r),1-m.set,m.bad);along(db[0],out.L.G,out.L.k);along(db[1],out.R.G,out.R.k);const T=[1,-1].map(s=>V(PX*s,B0,Z));shadowsFor(db.map((o,i)=>[o.position.x,o.position.z,1.2,3.0,Math.max(0,o.position.y-B0)]))}})}
// moving soft floor shadows [x,z,w,d,height], transparent. The baked floor shadow stays
const flM=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');let shs=null;
export function shadowsFor(list){if(!shs){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.filter='blur(10px)';g.fillStyle='rgba(0,0,0,.75)';g.beginPath();g.roundRect(28,28,72,72,20);g.fill();const tx=new THREE.CanvasTexture(c);shs=list.map((_,i)=>{const m=new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(1,1),m);o.rotation.x=-Math.PI/2;o.userData.nofit=true;o.userData.k=1;o.position.y=.013+i*.001;o.onBeforeRender=()=>{m.opacity=flM.material.opacity*o.userData.k};scene.add(o);return o})}
 list.forEach(([x,z,w,d,h],i)=>{const o=shs[i];o.position.x=x;o.position.z=z;o.scale.set(w*1.78,d*1.78,1);o.userData.k=clamp(1-h/2.6);o.visible=o.userData.k>.01})}
