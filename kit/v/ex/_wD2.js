// group wD, floor work: planks, suspended planks, lying core work, sit-ups
import {start,V,Q,D,lerp,ss,clamp,rot,rod,add,box,link,steel,dark,chrome,plate,vinyl,out,DIM,THREE,scene} from '../kit.js';
import {pose,fk as armFK,dir} from './_e_arms.js';
import {palm} from './_a_press.js';
import {toes,bx,disc} from './_d_leg_machines.js';
import {thumbFlat} from './_wD.js';
import {breath} from './_j_arms_core.js';
import {layBent,layY,headRest2,behindHead,chestF,thumb,flatHand,fk as legFK,win,armMix,legMix,handsFwd,bodyShadow,plateDisc,swingP,chain,cyl,tk,handOnHip,headF} from './_f_glutes_core_neck.js';
export * from '../kit.js';
export {pose,armFK,dir,palm,breath,layBent,layY,headRest2,behindHead,chestF,thumb,flatHand,legFK,win,armMix,legMix,handsFwd,bodyShadow,plateDisc,swingP,chain,cyl,tk,bx,disc,handOnHip,headF,toes};
const X=V(1,0,0),Y=V(0,1,0),SH=5.4,L=DIM.LT+DIM.LS-.05;
// foot up on the toes, tip T
export const tip=(T,phi,s)=>{const foot=rot(Y,s*3).multiply(rot(X,phi));return {A:T.clone().sub(V(0,-.6,1.55).applyQuaternion(rot(X,phi))),foot,pole:V(.05*s,-1,0)}};
export const tipLeg=(z=-8.4,x=.95,phi=62)=>(H,s)=>tip(V(s*x,.12,z),phi,s);
// straight body from the ankles A to shoulders at height sh. P = pose parts
export function line(A,sh,P){let b=(sh-A.y)/(L+SH),pt=0,H;for(let i=0;i<7;i++){const an=Math.asin(b);pt=90-an/D;H=V(0,A.y+Math.sin(an)*L,A.z+Math.cos(an)*L);pose({...P,pelvis:H,pitch:pt});b+=(sh-out.L.S.y)/(L+SH)}return {P:H,pt,S:out.L.S.clone()}}
// same shoulders S0, hips moved to H, trunk bent by P.spine
export function bend(B,H,P,S0=B.S,n=14){let pt=P.pitch??B.pt;H=H.clone();for(let i=0;i<n;i++){pose({...P,pelvis:H,pitch:pt});const S=out.L.S.clone().add(out.R.S).multiplyScalar(.5);pt+=(S.y-S0.y)*9;H.z+=S0.z-S.z}return {P:H,pt}}
export const openHands={thumb:{L:0,R:0}};
// forearm on the floor, elbow at e. fist: curled hand with the thumb up
export const foreArm=(ex=2.2,ez=4.95,fist=0,ey=.5)=>(S,s)=>armFK(S,s,{u:V(ex*s,ey,typeof ez==='function'?ez(s):ez).sub(S),fa:V(-.14*s,fist?.03:-.05,1),g:fist?100:176,curl:fist?1.42:.1});
export const plkRects=(x=2.1,z=6.5,fx=.95)=>[[x,z,1,3.8],[-x,z,1,3.8],[fx,-8,.9,1],[-fx,-8,.9,1],[0,0,2.6,9]];
// hips sag, corrected, hold
export const sagP=u=>u<.24?[0,ss(.03,.24,u),1]:u<.50?[0,1,1]:u<.68?[0,1-ss(.50,.68,u),1]:[0,0,0];
// down, then up, corrected in between
export const wrong2=u=>u<.18?[0,ss(.02,.18,u),1]:u<.32?[0,1,1]:u<.44?[0,1-ss(.32,.44,u),1]:u<.48?[0,0,0]:u<.62?[0,ss(.48,.62,u),-1]:u<.74?[0,1,-1]:u<.88?[0,1-ss(.74,.88,u),-1]:[0,0,0];
// ---- forearm plank holds. sh shoulder height, ez elbow z (or function of side and setup)
export function hold({sh=3.1,ez=4.95,ex=2.2,fist=0,squeeze=0,after,setup2,sag=1,phase=breath,...e}){const T=tipLeg(),base=f=>({neck:-10,head:-4,clav:{p:6},...openHands,arm:f,leg:T,...(fist?{thumb:{L:1,R:1}}:{})}),A=tip(V(0,.12,-8.4),62,1).A;
 start({primary:'abs',secondary:[],cam:[26,.6,21],cam2:[-30,5,12],setup:{cam:[26,.6,21]},phase,...e,fault:{red:['lower_back','hips'],cam:[34,4,4],phase:sagP,...e.fault},rects:e.rects||plkRects(),update(r,m){const b=m.bad,q=1-m.set,f=foreArm(ex,typeof ez==='function'?s=>ez(s,q):ez,fist),P=base(f);let B;
  if(q&&setup2)B=setup2(q,A,P,line);else B=line(A,sh+(squeeze?0:.05*r),P);
  const sq=squeeze*r*(1-b);
  if(q&&!setup2)bend(B,B.P.clone().add(V(0,.3*q,-.75*q)),{...P,spine:6*q,neck:-10+8*q},B.S.clone().add(V(0,-.1*q,-.75*q)));
  else if(b||sq)bend(B,B.P.clone().add(V(0,(-1.25*sag)*b+.22*sq,-.12*b)),{...P,spine:-30*sag*b+17*sq,neck:-10+6*b-2*sq},B.S.clone().add(V(0,0,-.12*b-.12*sq)));
  if(!fist)thumbFlat();if(after)after(r,m)}})}
// ---- feet in suspension straps
export function straps(z,y=12.4){const m=new THREE.MeshStandardMaterial({color:'#57534b',roughness:.9}),an=V(0,y,z);bx(.6,13.4,.6,steel,-4.6,6.7,z);bx(5.6,.6,.6,steel,-2.1,13.2,z);bx(.7,.45,5.6,steel,-4.6,.24,z);bx(2.4,.45,.7,steel,-4.6,.24,z);rod(V(-4.6,10.8,z),V(-2.4,13.0,z),.2,steel);add(new THREE.TorusGeometry(.28,.07,12,30),chrome,V(0,12.65,z));
 const F=[1,-1].map(()=>({m:link(.075,m),a:link(.07,m),b:link(.07,m),bar:link(.13,dark),c:add(box(1.3,.14,.75,.05),m)}));
 // foot with the instep lying in the loop
 return {an,rects:[[-4.6,z,.8,5.6]],put(i,A,foot){const f=F[i],w=x=>V(x,.16,.78).applyQuaternion(foot).add(A),J=w(0).lerp(an,.2);f.c.position.copy(w(0));f.c.quaternion.copy(foot).multiply(rot(X,32));f.a.set(w(.62),J.clone().add(V(.4,0,0)));f.b.set(w(-.62),J.clone().add(V(-.4,0,0)));f.bar.set(J.clone().add(V(-.52,0,0)),J.clone().add(V(.52,0,0)));f.m.set(J,an)}}}
// hands crossed on the chest
export const crossed=(S,s)=>{const c=chestF(),f=c.d(-s*.95,.38,.12).normalize(),pm=c.d(0,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:c.p(-s*1.05,5.0+(s>0?.12:-.12),1.42+(s>0?.30:0)),f,k:thumb(f,pm,s),pole:c.d(1.5*s,-1.0,-.1),curl:.38,gp:.12}};
// whole leg swung sideways about the hip (lying down)
const turned=(g,h,a)=>{if(!a)return g;const R=rot(Y,a);return {A:g.A.clone().sub(h).applyQuaternion(R).add(h),pole:g.pole.clone().applyQuaternion(R),foot:R.multiply(g.foot)}};
// ---- lying flat, legs working. legs(r,s,m) -> {th,kn,ab,pf}
export function lying({legs,t0=5,arms,fl=0,backUp=1,badT=34,badP=17,...e}){
 start({follow:0,primary:'abs',secondary:[],cam:[28,10,16],cam2:[-30,10,12],setup:{cam:[28,10,16]},...e,fault:{red:['lower_back'],cam:[33,6,6],...e.fault},rects:bodyShadow,update(r,m){const b=m.bad,q=1-m.set,t=t0*(1-q)-badT*b,p=-90-t0*(1-q)+badP*b,H=layBent(p,t,fl),N=headRest2(H,p,t);
  pose({pelvis:H,pitch:p,spine:t,neck:N.neck+12*q,head:N.head+10*q,...openHands,arm:arms||((S,s)=>flatHand(S,s,.75,5.5)),leg:(h,s)=>{const g=legs(r,s,m);return legMix(s>0?win(q,.0,.6):win(q,.35,1),s,{A:V(1.1*s,.71,3.3),pole:V(.08*s,1,.2)},turned(legFK(h,s,g.th,g.kn??4,g.ab??-3,g.pf??32),h,s*(g.yw||0)),.35)}});thumbFlat()}})}
