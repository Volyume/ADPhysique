// shared helpers of group wL: dips, skull crushers, pushdowns, close grip presses, wrist and grip work
import {start,V,Q,D,lerp,ss,clamp,rot,out,link,box,add,rod,steel,chrome,dark,plate,vinyl,tower,pulley,barbell,dumbbell,along,bench,DIM,THREE,scene,B,bi} from '../kit.js';
import {pose,dir,fk,stand,holdBar,cbar,rope,dhandle,redSide,vWing,vAtStart,hang,palm as palmN,sit,sit2,fore,wbench,freeThigh,vSit,mixA,vHinge,band} from './_e_arms.js';
import * as VA from './_va.js';
import {onBench,legsBench,decline,seatLegs,pairDB,handles,reachY,onBench as ob} from './_g_press.js';
import {kp} from './_wA.js';
import {seq,keepAmber,midFault} from './_vf.js';
export * from '../kit.js';
export {pose,dir,fk,stand,holdBar,cbar,rope,dhandle,redSide,vWing,vAtStart,hang,palmN,sit,sit2,fore,wbench,freeThigh,vSit,mixA,vHinge,band,VA,onBench,legsBench,decline,seatLegs,pairDB,handles,reachY,kp,seq,keepAmber,midFault};
export const X1=V(1,0,0),Y1=V(0,1,0),TS=['chest','front_delts'];
// ---- dip between two bars or rings at height Y. mis: lean | shallow | none. setup: stand (from the floor) | sunk (from a bent-arm support) | grab (hands off the bars)
export function dip({Y=9,X=2.75,mis='lean',from='stand',p=[7,20],deep=0,arm=null,leg=null,body=null,floor=0,neck=[-3,-8],map=null,...ex},draw=()=>{}){
 start({primary:'triceps',secondary:TS,first:'lower',cam:[24,8,-25],cam2:[30,7,16],setup:{cam:[30,7,16]},follow:0,...ex,update(ra,M){const r0=map?map(ra):ra,x=M.bad,j=1-M.set,st=from==='stand',w=st?VA.ss(.45,1,j):0,fl=st?VA.ss(0,.6,j):0,r=from==='sunk'?lerp(r0,.8,ss(0,1,j)):r0,le=mis==='lean'?x:0;
  const P={pelvis:V(0,lerp(Y+.45,Y-2.15-deep,r)-(Y-floor-8.07)*w+.75*le*r,lerp(-.35,-.75,r)-1.0*le*r),pitch:lerp(...p,r)-5*(st?j:0)+30*le*r-(from==='grab'?4*j:0),spine:from==='sunk'?9*j:0,neck:lerp(...neck,r)-9*le*r+(from==='sunk'?8*j:0),clav:{e:lerp(-4,8,r),p:0}};
  const c={r,x,j,P,w,fl};if(body)body(P,c);
  P.arm=(S,s)=>{let o={G:V(X*s,Y,.2),f:V(s*.72,-.7,.05),k:V(0,.05,1),gr:.62,pole:V(s*.22,.1,-1),curl:.95};if(arm)o={...o,...arm(S,s,c)};return from==='grab'?VA.grab(o,s,j,V(2.35,Y+1.9,2.3),V(.35,.5,.2),{k:V(-.5,.5,.5),pole:V(.6,-1,-.6),tf:V(0,.2,1)}):o};
  P.leg=(H,s)=>{if(leg)return leg(H,s,c);const L=s>0;return VA.unfold(fl,w,s,V(L?-.7:.7,H.y-(L?2.55:3.5),H.z-4.2),L?62:70,H,V(1.1*s,.71+floor,-.25))};
  pose(P);draw(c)}})}
// ---- lying triceps extension. b: frame from onBench/decline, u: upper arm angle, f: forearm angles top and bottom, gx: hands
export function skull({b,inc=0,up=42,u=177,f=[187,297],gx=2.17,g=180,mis='wing',other=null,leg,hold:h0={x:2.17,u:-.7,f:1.75},...ex},draw=()=>{}){
 start({primary:'triceps',secondary:[],first:'lower',cam:[29,11,15],cam2:[-28,14,16],setup:{cam:[-26,15,19]},fault:{red:['elbows']},follow:0,rects:b.rects,...ex,update(r,M){const x=M.bad,j=1-M.set,w=mis==='wing'?x:0,d=mis==='drift'?x:0,L=VA.lie(j,b.P,b.pt,{inc,up});
  const P={pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,thumb:other?{R:0}:undefined,clav:{e:-1,p:4},leg:leg||b.leg||legsBench(),arm:(S,s)=>other&&s<0?other(S,s,j,L):VA.up(fk(S,s,{u:dir(s,u+34*d,.02+.70*w),fa:dir(s,lerp(...f,r)+14*d,.0-.3*w),g,gx}),S,s,L.sp,j,h0)};pose(P);if(other)pose(P);draw(r,M)}})}
export const skullBar=(o={})=>barbell({plates:[[1.35,.36]],half:7.2,grip:4.9,...o});
// ---- standing pushdown at a high pulley. returns {tw,P,rects}
export function pushStation(z=6.4,pz=4.3){const tw=tower({z,h:18,travel:4.2}),P=V(0,17,pz);pulley(P);add(box(.6,.5,z-pz+.1),steel,V(0,17.6,(z+pz)/2-.1));return {tw,P,rects:tw.rects}}
export const PUSH={primary:'triceps',secondary:[],cam:[33,6,-9],cam2:[-33,8,-11],setup:{cam:[33,7,8]},follow:0};
// free hand resting on the hip
export {handOnHip} from './_f_glutes_core_neck.js';
// overhead extension standing in front of a low pulley (or band anchor) behind the lifter. arms(S,s) from u/f angles
export const OH={primary:'triceps',secondary:[],follow:0,cam:[29,6,20],cam2:[-22,6,27],setup:{cam:[29,6,20]},fault:{phase:vAtStart(.8),red:['elbows','shoulders'],cam:[8,6,33]}};
export const splitLeg=(H,s)=>({A:V(1.15*s,.71,s>0?1.5:-1.3),pole:V(.1*s,0,1)});
export function lowTower({x=0,z=-9.2,py=2.2,travel=4.6,h=17}={}){const tw=tower({x,z,h,travel}),P=V(x,py,z+1.5);pulley(P);add(box(.6,.5,1.7),steel,V(x,py-.65,z+.8));return {tw,P,rects:tw.rects}}
// smith machine frame with its bar. returns {bar,rects}
export function smithFrame(BZ,{X=5.3,TOP=16.5,plates=[[2.0,.45]]}={}){const bar=barbell({plates,half:8.6,grip:6.3}),ZU=BZ-1.62;for(const s of [1,-1]){add(box(.75,1.5,.75),dark,V(X*s,0,0),bar);add(box(.22,.5,.9),chrome,V(4.7*s,0,-.45),bar);rod(V(X*s,.5,BZ),V(X*s,TOP,BZ),.17,chrome);add(box(.65,TOP,.8),steel,V(X*s,TOP/2,ZU));add(box(.8,.5,7.4),steel,V(X*s,.26,ZU+2.0));add(box(.65,.5,2.6),steel,V(X*s,TOP,BZ-.7));for(let i=0;i<6;i++)rod(V(X*s,4+i*1.9,ZU+.35),V(X*s,4+i*1.9,ZU+.8),.1,chrome)}
 add(box(2*X,.5,.6),steel,V(0,TOP,ZU));add(box(2*X,.5,.6),steel,V(0,.26,ZU-.9));return {bar,rects:[[X,ZU+2,.8,7.4],[-X,ZU+2,.8,7.4],[0,ZU-.9,10.6,.6]]}}
// two gym rings on a tall frame, hoops leaning outside the forearms. put() after pose()
export function ringRig({YB=20.6,AX=3.5,W=5.9}={}){const R=[leanRing(),leanRing()],rects=[];for(const s of [1,-1]){add(box(.7,YB+.8,.7),steel,V(W*s,(YB+.8)/2,0));add(box(.8,.45,7.6),steel,V(W*s,.24,0));for(const d of [1,-1])rod(V(W*s,.4,3.2*d),V(W*s,6,.1*d),.2,steel);rects.push([W*s,0,.8,7.6])}add(box(2*W+.6,.7,.7),steel,V(0,YB+.45,0));
 return {rects,put:(lean=1)=>['L','R'].forEach((k,i)=>{const s=i?-1:1,o=out[k];R[i](o.G,o.k,V(AX*s,YB,0),s,lean)})}}
import {leanRing} from './_wG2.js';
import {dipBelt} from './_wA.js';
import {pausePh} from './_wB.js';
export {dipBelt};
// ring grip: thumb turned tn deg from pointing inwards (90 = straight ahead, more = turned out)
export const ringHand=(s,tn)=>({f:null,k:V(-Math.cos(tn*D)*s,0,Math.sin(tn*D)),gr:.55,gp:.26});
// ---- close grip bar presses on any bench. b frame; top/bot(S,P) -> [y,z] of the bar; rk [y,z] hook height and upright z
export function uprights(Y,Z,rx=4.6,dz=.4){for(const s of [1,-1]){add(box(.55,Y+.5,.55),steel,V(rx*s,Y/2+.25,Z));add(box(.7,.42,4.4),steel,V(rx*s,.24,Z+dz));rod(V(rx*s,Y,Z+.2),V(rx*s,Y,Z+1.0),.13,chrome);rod(V(rx*s,Y,Z+1.0),V(rx*s,Y+.6,Z+1.1),.13,chrome)}rod(V(-rx,.9,Z-.6),V(rx,.9,Z-.6),.2,steel);return [[rx,Z+dz,.7,4.4],[-rx,Z+dz,.7,4.4]]}
export function closePress({b,bar,gx=2.0,top,bot,rk,G0,leg,pole=[.35,-1,.8],bad=[1.95,-.4,-.05],mis='flare',neck=-19,head=7,p=-5,...ex},after=()=>{}){const rr=rk?uprights(...rk):[];
 start({primary:'triceps',secondary:['chest'],first:'lower',cam:[24,15,20],cam2:[-24,15,20],setup:{cam:[-24,15,20]},follow:0,fault:{red:['elbows','shoulders']},...ex,rects:[...b.rects,...rr,...(ex.rects||[])],update(r,M){const x=M.bad,f=mis==='flare'?x:0,j=1-M.set;let G;
  pose({pelvis:b.P,pitch:b.pt,neck,head,clav:{e:-3,p},arm:(S,s)=>{const t=top(S),q=bot(S);G=VA.rackPos(j,V(0,lerp(t[0],q[0],r),lerp(t[1],q[1],r)),rk?rk[0]+.28:10,rk?rk[1]+.75:-6);const pl=V(...pole).lerp(V(...bad),f);pl.x*=s;return VA.grab({G:V(gx*s,G.y,G.z),k:V(-s,0,0),pole:pl},s,j,V(...G0),V(0,-.5,-.3),VA.RK)},leg:leg||b.leg||legsBench()});bar.position.copy(G);after(G,r,M)}})}
export {pausePh};
// ---- forearm on the thigh (or bench): elbow at a fixed place, o.w wrist bend (+ towards the palm), o.g 0 palm up .. 180 palm down, dy/tilt lift the elbow or the hand
export const foreG=(S,s,{w=0,g=180,dy=0,tilt=0,ex=2.0,curl=1,gr=DIM.GR,gp=DIM.GP,yaw=-.03}={})=>{const ey=6.14+dy,E=V(ex*s,ey,S.z-Math.sqrt(Math.max(.2,DIM.LUP**2-(S.y-ey)**2-(S.x-ex*s)**2))),fa=V(yaw*s,-.02+Math.sin(tilt*D),Math.cos(tilt*D)).normalize(),u=E.clone().sub(S),q=fk(S,s,{u,fa,g,w,curl,gr,gp});
 q.G.sub(S).addScaledVector(u.clone().normalize(),-DIM.LUP).add(E);q.pole=u.clone().addScaledVector(fa,-DIM.LF);return q};
export const DOWN=[46,-48];
// barbell curl with a thick grip. rad: thickness. mistake: the hand opens halfway up and the bar rolls into the fingers
export function thickCurl({bar,gp=.43,gx=2.4,...ex}){start({primary:'forearms',secondary:['biceps'],follow:0,cam:[21,7,28],cam2:[-27,7,18],setup:{cam:[21,7,28]},...ex,fault:{red:['wrists','forearms'],cam:[27,6,20],phase:midFault(.55),...ex.fault},update(r,m){const x=m.bad,q=1-m.set,P=vHinge({pelvis:V(0,8.55,0),clav:{e:-1}},q);
  pose({...P,thumb:{L:.75-.6*x,R:.75-.6*x},leg:stand(1.4),arm:(S,s)=>fk(S,s,{u:dir(s,5+8*q,.08),fa:dir(s,lerp(19,134,r)+6*q,.05),gx,w:-34*x,gp:gp+.02*x,gr:lerp(.92,1.2,x),curl:lerp(.80,.36,x)})});holdBar(bar)}})}
// thumb set by hand after pose(): T = three directions as [towards thumb side, along the fingers, out of the palm]
export function thumbTo(k,T){const o=out[k],s=k==='L'?1:-1,pm=o.f.clone().cross(o.k).multiplyScalar(s);for(let i=1;i<=3;i++){const b=B[bi['finger1-'+i+'.'+k]],q=B[b.parent],d=b.t.clone().sub(b.h).applyQuaternion(b.R).normalize(),t=T[i-1],g=o.k.clone().multiplyScalar(t[0]).addScaledVector(o.f,t[1]).addScaledVector(pm,t[2]).normalize();b.p.copy(b.h).sub(q.h).applyQuaternion(q.R).add(q.p);b.R.premultiply(Q().setFromUnitVectors(d,g))}}
export const PINCH=[[.25,.55,.80],[-.05,.93,.38],[-.22,.97,-.05]];
// two smooth plates held together by their rims' upper edge between straight fingers and the thumb. axis = palm direction
export function platePair(R=1.45,t=.27){const g=new THREE.Group();scene.add(g);for(const s of [1,-1]){const o=add(new THREE.CylinderGeometry(R,R,t-.03,64),plate,V(0,s*t/2,0),g);add(new THREE.CylinderGeometry(R*.985,R*.985,t,64),plate,V(0,s*t/2,0),g);add(new THREE.CylinderGeometry(.27,.27,t+.012,32),dark,V(0,s*t/2,0),g)}g.R=R;
 // depth: how far the rim sits below the wrist along the fingers, tip: turn about the pinch
 g.hold=(k,{depth=1.0,off=.42,tip=0}={})=>{const o=out[k],pm=palmN(k),f=o.f.clone().applyAxisAngle(pm,tip*D),c=o.W.clone().addScaledVector(o.f,depth+.45).addScaledVector(f,R-.45).addScaledVector(pm,off);g.position.copy(c);g.quaternion.setFromUnitVectors(Y1,pm)};return g}
