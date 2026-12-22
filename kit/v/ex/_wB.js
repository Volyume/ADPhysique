// shared helpers of group wB (presses, flys, push-ups, landmine and band chest work)
import {start,pose,V,Q,D,lerp,rot,ss,barbell,dumbbell,along,box,add,rod,steel,chrome,dark,vinyl,plate,out,DIM,THREE,scene,link,tower,pulley,mid,bd,onBench,legsBench,pairDB,flyArm,reachY,columns,handles,sweep,uprightBench,seatLegs,decline} from './_g_press.js';
import {bp} from './_a_press.js';
import * as VA from './_va.js';
import {seq,keepAmber,redArm,midFault,riseFault} from './_vf.js';
export * from './_g_press.js';
export {bp} from './_a_press.js';
export {VA,seq,keepAmber,redArm,midFault,riseFault};
export const X1=V(1,0,0),Y1=V(0,1,0);
const nl=(a,b,w)=>a.clone().normalize().lerp(b.clone().normalize(),w).normalize();
// split stance: left foot in front, taken with one step during the setup (j 1..0). up = extra heel lift of the back foot
export const split=(j=0,{zf=1.7,zb=-2.4,z0=-1.0,up=0}={})=>(q,s)=>{if(s>0)return {A:V(1.3,.71+.75*Math.sin(Math.PI*j),lerp(zf,z0,j)),pole:V(.12,0,1)};
 const a=10+up,t=V(0,-.6,1.55),r0=rot(X1,10),r1=rot(X1,a);return {A:V(-1.35,.98,zb).add(t.clone().applyQuaternion(r0)).sub(t.clone().applyQuaternion(r1)),foot:rot(Y1,-12).multiply(r1),pole:V(-.15,0,1)}};
export const thr=(a,b,x)=>V(...a).lerp(V(...b),x);
// standing fly between two columns. fault: bend | face | turn | legs
export function cableFly({X=8.9,Z=-1.4,H=19,py=12.6,A,B,L=5.7,pitch=[8,8],spine=[0,0],clav=[[-1,-1],[-8,7]],mis='bend',B2=[-.26,.26,.93],...ex}){
 const c=columns({X,Z,py,H}),h=handles(c.P),a=V(...A),b=V(...B),arm=sweep(a,b,L);
 start({primary:'chest',secondary:[],first:'lift',setup:{cam:ex.cam2},follow:0,rects:c.rects,...ex,update(r,M){const x=M.bad,j=1-M.set,legs=mis==='legs',dp=legs&&M.f?Math.sin(Math.PI*Math.min(1,r/.6))**2:0,y=legs?x:0;
  const sw=mis==='face'&&x>0?sweep(a,b.clone().normalize().lerp(V(...B2),x),L):arm;
  pose({pelvis:V(0,8.28-.12*j-1.25*dp+.12*y,-.25-.5*j-.5*dp+.35*y),pitch:lerp(...pitch,r)-6*j+15*dp-13*y,spine:lerp(...spine,r)+4*j-6*y,neck:lerp(-3,-3,r),clav:{e:lerp(...clav[0],r)+(mis==='face'?7*x:0),p:lerp(...clav[1],r)},
   arm:(S,s)=>{const o=sw(S,s,r,-.25,1-.24*j-(mis==='bend'?.34*x:0));if(mis==='turn'&&x>0){o.k=nl(o.k,V(-s,-.1,-.15),x*.93);o.pole=nl(o.pole,V(s,.35,-.1),x)}return o},
   leg:split()});h();c.set(r)}})}
// lying or seated cable press/fly shared frame. arm targets come from fn(S,s,r,x,j)
// pressing path between start G0 and end G1 with a slight outward bow
export const pth=(a,b,r,bow=.25)=>{const g=a.clone().lerp(b,r);g.x+=Math.sign(a.x||1)*bow*Math.sin(Math.PI*r);return g};
// seat with an upright pad
export function seatPad({rec=6,seat=4.5,backH=7.4,z=.35}={}){add(box(3.0,.6,3.1,.26),vinyl(),V(0,seat-.3,z));const a=-rec*D,u=V(0,Math.cos(a),Math.sin(a)),n=V(0,-Math.sin(a),Math.cos(a)),B0=V(0,seat+.1,-.85).addScaledVector(n,-.3),bk=add(box(2.9,backH,.6,.26),vinyl(),B0.clone().addScaledVector(u,backH/2));bk.rotation.x=a;
 add(box(.8,seat-.9,.8),steel,V(0,(seat-.9)/2+.3,z-.1));const q=B0.clone().addScaledVector(u,backH*.62).addScaledVector(n,-.55);rod(V(0,.4,q.z-.35),q,.27,steel);return {u,n,B0,q}}
const wheel=(r,w,m,p,x)=>{const o=add(new THREE.CylinderGeometry(r,r,w,48),m,V(x,0,0),p);o.rotation.z=Math.PI/2;return o};
// press machine with one lever each side. high pivot: frame over the lifter; low pivot: levers rise from the base. plates on horns or a weight stack.
// conv: deg the lever axis is turned in, so the handles come together. fit: how far the arm extends
export function leverPress({rec=6,seat=4.5,low=false,pivot=[17,1.5],h0=[9.75,1],gx=3.2,hx=4.2,conv=0,stack=false,tz=-3.6,backH=7.4,fit=5.92,horn=low?[1.4,-2.5]:[-.5,2.2],pr=1.75,np=2,end=null}){
 const rects=[],[py,pz]=pivot,pad=seatPad({rec,seat,backH});
 add(box(3.8,.5,.8),steel,V(0,.3,1.9));add(box(.9,.5,Math.abs(tz)+2.4),steel,V(0,.3,(tz+2.2)/2));rects.push([0,1.9,3.8,.8],[0,(tz+2.2)/2,.9,Math.abs(tz)+2.2]);
 if(!low){for(const s of [1,-1]){add(box(.5,py+.2,.7),steel,V(2.55*s,(py+.2)/2,tz));add(box(.5,.55,pz-tz+.8),steel,V(2.55*s,py,(pz+tz)/2+.1));add(box(.7,.42,2.8),steel,V(2.55*s,.24,tz));rects.push([2.55*s,tz,.7,2.8]);rod(V(2.4*s,py,pz),V((hx+.35)*s,py,pz),.22,chrome)}
  add(box(5.6,.5,.6),steel,V(0,py,tz));add(box(5.1,.45,.6),steel,V(0,.8,tz));add(box(5.1,.45,.5),steel,V(0,py*.62,tz));rod(V(0,py*.62,tz),pad.q,.22,steel)}
 else{add(box(2*hx+1.0,.5,.8),steel,V(0,.3,pz));rects.push([0,pz,2*hx+1,.8]);for(const s of [1,-1]){add(box(.35,py+.1,.8),steel,V((hx-.55)*s,(py+.1)/2,pz));rod(V((hx-.8)*s,py,pz),V((hx+.35)*s,py,pz),.24,chrome)}
  if(!stack){add(box(3.8,.5,.8),steel,V(0,.3,tz));rects.push([0,tz,3.8,.8])}}
 let tw=null;if(stack){tw=tower({z:tz-1.4,h:13.5,w:3.6,travel:4});rects.push(...tw.rects);rod(V(-hx,py,pz),V(hx,py,pz),.2,steel);wheel(.8,.3,dark,scene,0).position.set(0,py,pz);rod(V(0,py-.75,pz),V(0,.72,tz-.2),.05,dark);pulley(V(0,.98,tz-.4),X1,.4);rod(V(0,1.0,tz-.8),V(0,3,tz-1.2),.05,dark)}
 const r0=s=>V((gx-hx)*s,h0[0]-py,h0[1]-pz),ax=s=>V(Math.cos(conv*D),0,s*Math.sin(conv*D)),g=[1,-1].map(s=>{const L=new THREE.Group();L.position.set(hx*s,py,pz);scene.add(L);const h=r0(s),e=V(0,h.y,h.z);
  rod(V(0,0,0),e,.24,steel,L);add(new THREE.SphereGeometry(.25,20,14),steel,e.clone(),L);rod(e,V(h.x-.2*s,h.y,h.z),.13,chrome,L);rod(V(h.x+.62*s,h.y,h.z),V(h.x-.72*s,h.y,h.z),.19,dark,L);wheel(.5,.5,dark,L,0);
  if(!stack){const b=V(0,horn[0],horn[1]),a=e.clone().multiplyScalar(low?.42:.4);rod(a,b,.2,steel,L);rod(e.clone().multiplyScalar(low?.06:.02),b,.17,steel,L);rod(b,b.clone().add(V(2.3*s,0,0)),.17,chrome,L);
   const H=new THREE.Group();H.position.copy(b);L.add(H);wheel(.36,.12,steel,H,.42*s);for(let i=0;i<np;i++){const x=(.7+.42*i)*s;wheel(pr,.34,plate,H,x);wheel(pr*.86,.39,dark,H,x);wheel(pr*.34,.42,plate,H,x)}wheel(.3,.2,steel,H,(.68+.42*np)*s)}
  return L});
 let ang=0;const qt=(r,s)=>rot(ax(s),(low?1:-1)*ang*r),m={rects,tw,handle:(r,s)=>r0(s).applyQuaternion(qt(r,s)).add(V(hx*s,py,pz)),dir:(r,s)=>V(-s,0,0).applyQuaternion(qt(r,s)),set:(a,b=a)=>{g[0].quaternion.copy(qt(a,1));g[1].quaternion.copy(qt(b,-1));tw&&tw.set(a)},
  // largest swing that the arm can follow from shoulder S
  solve:S=>{for(ang=0;ang<70;ang+=.25)if(m.handle(1,1).distanceTo(S)>fit&&ang>8)break;return ang}};return m}
// seated press on a leverPress machine. mis: 'lag' | 'flare' | 'shrug' | 'none'
export function seatedPress(m,{rec=6,P=V(0,5.38,.2),neck=-6,head=0,pole=[1,-.75,-.3],mis='none',feet=3.5,k=.3,lagBy=.55,clv={},...ex}){
 const body=(r,M,rr)=>{const x=M.bad,j=1-M.set,L=VA.sit(j,P,-rec,neck+10,k),fl=mis==='flare'?x:0,sh=mis==='shrug'?x:0,lg=mis==='lag'?x:0;
  pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:L.neck+(4-10)*1+6*sh*0,head,twist:-9*lg,clav:{e:-3+17*sh,p:lerp(-7,-2,r)+6*sh},arm:(S,s)=>{const q=s>0?r:rr;return VA.grab({G:m.handle(q,s),k:m.dir(q,s),pole:V(s*pole[0],lerp(pole[1],.12,fl),pole[2])},s,j,V(1.6,6.35,2.5),V(.5,0,-.2),{pole:V(.5,-.2,-1)})},leg:(H,s)=>({A:V(2.0*s,.71,feet),pole:V(.3*s,1,.8)})})};
 body(0,{bad:0,set:1},0);const S=out.L.S.clone();S.z+=.25;m.solve(S);
 start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',setup:{cam:ex.cam2},follow:0,rects:m.rects,...ex,update(r,M){const rr=mis==='lag'?r*(1-lagBy*M.bad):r;body(r,M,rr);m.set(r,rr)}})}
// ---- cable work lying on a bench or sitting: columns behind the shoulders
// standing press with something pulling back from behind (cables or bands). ends(s) places the pull
export function standPress({G0=[3.1,12.55,1.7],G1=[1.45,13.0,6.2],pitch=5,mis='lean',one=false,dz=0,pole=[1,-.8,-.35],k=[-1,.12,0],...ex},after=()=>{}){
 start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',setup:{cam:ex.cam2},follow:0,...ex,update(r,M){const x=M.bad,j=1-M.set,ln=mis==='lean'?x:0,ar=mis==='arch'?x:0;
  pose({pelvis:V(0,8.3-.1*j-.28*ln,.05-.4*j+1.0*ln+.75*ar+dz),pitch:pitch-3*j+21*ln-24*ar,spine:9*j-16*ar,neck:-2+5*j-12*ln+20*ar,clav:{e:-1,p:lerp(-7,5,r)},
   arm:(S,s)=>{const g=pth(V(...G0),V(...G1),r,.3);g.x*=s;g.y+=-.75*ln+.3*ar;g.z+=dz+2.5*ln-2.15*ar;return VA.curlUp({G:g,k:V(k[0]*s,k[1],k[2]),pole:V(s*pole[0],lerp(pole[1],pole[1]+.15,r),pole[2])},s,j,V(3.3,10.3,2.0),.4)},leg:split(0,{up:20*ln})});after(r,M)}})}
// bench press family. top: height at lockout over the shoulders. drift/flare/sink: size of the mistake
export function benchBar(bar,{gx=3.6,topY=11.15,rx=4.6,cam=[21,25,19],cam2=[3,20,30],scam=[-25,17,22],flare=0,drift=0,driftTop=0,sink=0,zb=-4.15,yb=6.95,off=0,...ex},after=()=>{}){
 const bn=benchFlat();for(const s of [1,-1]){add(box(.55,9.6,.55),steel,V(rx*s,4.8,-7.2));add(box(.7,.42,4.2),steel,V(rx*s,.24,-7.2));rod(V(rx*s,8.9,-6.9),V(rx*s,8.9,-6.2),.13,chrome);rod(V(rx*s,8.9,-6.2),V(rx*s,9.5,-6.1),.13,chrome)}rod(V(-rx,.9,-7.9),V(rx,.9,-7.9),.2,steel);
 start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam,cam2,setup:{cam:scam},...ex,rects:[...bn.rects,[rx,-7.2,.7,4.2],[-rx,-7.2,.7,4.2],...(ex.rects||[])],update(r,M){const b=M.bad,q=1-M.set,k=Math.min(1,q*2),k2=Math.max(0,q*2-1);
  // G = middle of the bar's end sections; off = how far the hands sit below them
  const G=V(0,lerp(topY,yb,r)-sink*b*r-(topY-9.8)*k2,lerp(-5.35,zb,r)-drift*b-driftTop*b*(1-.5*r)-1.15*k);
  pose({pelvis:V(0,5.62,0),pitch:-90,neck:4,clav:{e:-3+3*(sink?b:0),p:-6+(sink?10*b:0)},arm:(S,s)=>({G:V(gx*s,G.y-off,G.z),k:V(-s,0,0),pole:V(s,-1+flare*b,.55-(flare*1.35)*b)}),leg:(H,s)=>({A:V(2.3*s,.71,2.7),pole:V(.35*s,1,.7)})});
  bar.position.copy(G);after(G,r,M)}})}
import {bench} from '../kit.js';
const benchFlat=()=>bench({y:4.4,z0:1.0,z1:-7.6});
// one clean rep with a pause at the bottom, 4.05 s long (use reps:1.15)
export const pausePh=(dn=1.35,hold=1.2,up=.95)=>t=>t<.08?0:t<.08+dn?ss(0,1,(t-.08)/dn):t<.08+dn+hold?1:t<.08+dn+hold+up?1-ss(0,1,(t-.08-dn-hold)/up):0;
// steel chain hanging from a moving bar end; the links that reach the floor pile up. n links per strand
export function chains(xs,{n=27,p=.36,z=.26}={}){const g=new THREE.TorusGeometry(.17,.052,8,16);g.scale(.78,1.18,1);const st=[];
 for(const x of xs)for(const q of [1,-1]){const L=[];for(let i=0;i<n;i++){const o=add(g,steelC,null);const k=n-1-i,a=k*.95+(q>0?0:3),rr=.14+.05*(k%7);L.push([o,V(x+rr*Math.cos(a),.07+.09*Math.floor(k/5),q*.34+rr*Math.sin(a))])}st.push([x,q,L])}
 return G=>st.forEach(([x,q,L])=>L.forEach(([o,f],i)=>{const over=i<3,y=G.y-.05-p*(i-1.2),t=V(x,over?G.y+[.30,.16,-.22][i]*1:y,G.z+q*(over?[.05,.24,z][i]:z)),w=ss(.5,.02,y),lay=clampA(w);o.position.copy(t).lerp(V(f.x,f.y,G.z*0+f.z+Z0),lay);const e=V(0,0,1);
  o.quaternion.copy(rot(Y1,i%2?90:0)).slerp(rot(X1,90).multiply(rot(V(0,0,1),i*54)),lay)}))}
let Z0=-4.35;export const chainZ=z=>Z0=z;const clampA=v=>Math.max(0,Math.min(1,v)),steelC=new THREE.MeshStandardMaterial({color:'#8f8b83',roughness:.4,metalness:.85});
// bench whose back can be tilted too far (mistake). returns tilt(inc)
export function tilter(b,inc0=32){const parts=b.g.children.filter(o=>Math.abs(o.rotation.x-inc0*D)<1e-6),piv=V(0,4.125,-.9),keep=parts.map(o=>o.position.clone().sub(piv)),post=b.g.children.find(o=>o.geometry.type==='CylinderGeometry');
 return inc=>{const e=inc-inc0;parts.forEach((o,i)=>{o.rotation.x=inc*D;o.position.copy(keep[i]).applyQuaternion(rot(X1,e)).add(piv)});if(e>0||post.userData.t){post.userData.t=1;const p0=V(0,3.5,-1.3),p1=V(0,3.8+3.4*Math.sin(inc*D),-.9-3.4*Math.cos(inc*D)),d=p1.clone().sub(p0);post.position.copy(p0).addScaledVector(d,.5);post.quaternion.setFromUnitVectors(Y1,d.normalize())}}}
export {bandLink,bandGrip,bandMat} from './_a_press.js';
// ---- pressing on an inclined, declined or flat pad against two cable columns (press) or with the arms sweeping (fly)
// b: {P,pt} frame, G(S,s,r) grip target, inc: pad angle for the setup, up: how far the trunk is raised at the start
export function padPress({b,inc,up=24,G,k=[-1,0,.1],pole=[1,-1,.35],pole1=null,leg,neck=-19,head=7,p=[-6,-6],one=false,other=null,mis=()=>({}),tilt=null,hx=2.6,...ex},after=()=>{}){
 start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',setup:{cam:ex.cam2},follow:0,...ex,update(r,M){const x=M.bad,j=1-M.set,m=mis(x,r),L=VA.lie(j,b.P,b.pt,{inc,up}),e=m.tilt||0;if(tilt)tilt(inc+e);
  const P={pelvis:L.pelvis.clone().add(m.dP||V(0,0,0)),pitch:L.pitch+e,spine:L.spine,twist:m.twist||0,neck:neck+L.nk+(m.neck||0),head,clav:{e:-3+(m.e||0),p:lerp(...p,r)+(m.p||0)},arm:(S,s)=>{if(other&&s<0)return other(S,s,j,L);const g=G(S,s,r);if(m.dG)g.add(V(m.dG.x*s,m.dG.y,m.dG.z));
   const pl=V(...(m.pole||pole));pl.x*=s;return VA.up({G:g,k:V(k[0]*s,k[1],k[2]),pole:pl},S,s,L.sp,j,{x:hx})},leg};pose(P);if(other)pose(P);after(r,M)}})}
// incline press path: hands from beside the upper chest to over the shoulders
export const incPath=(end=1.55)=>(S,s,q)=>{const r=1-q;return V(s*(lerp(end,4.2,r)+.25*Math.sin(Math.PI*r)),S.y+lerp(reachY(2.17-end,.15),2.0,r),S.z+lerp(.15,1.2,r))};
// ---- landmine: bar pivoting in a floor sleeve at PV, length L to the tip. pt(a,d): point at d along the bar when it stands a deg up
export function landmine(PV,L=16.4,{plates=1,pd=4.0}={}){const bar=new THREE.Group();bar.position.copy(PV);scene.add(bar);add(box(2.8,.3,2.2),steel,V(PV.x,.15,PV.z));for(const s of [1,-1])add(box(.22,1.0,.8),steel,V(PV.x+.42*s,.7,PV.z));rod(V(PV.x-.55,PV.y,PV.z),V(PV.x+.55,PV.y,PV.z),.17,chrome);
 add(box(.55,.55,1.1),dark,V(0,0,.35),bar);rod(V(0,0,.6),V(0,0,L-pd),.15,chrome,bar);rod(V(0,0,L-pd),V(0,0,L-pd+.22),.4,steel,bar);rod(V(0,0,L-pd+.2),V(0,0,L),.25,chrome,bar);
 for(let i=0;i<plates;i++)for(const [R,w,m] of [[1.15,.42,plate],[.97,.47,dark],[.45,.5,plate]]){const o=add(new THREE.CylinderGeometry(R,R,w,56),m,V(0,0,L-pd+.45+.47*i),bar);o.rotation.x=Math.PI/2}
 return {bar,L,rects:[[PV.x,PV.z,2.8,2.2]],aim:d=>{bar.quaternion.setFromUnitVectors(V(0,0,1),d.clone().normalize());bar.updateMatrixWorld()},pt:(d,l)=>PV.clone().addScaledVector(d.clone().normalize(),l)}}
import {toe} from './_c_squat_hinge.js';
import {handOnHip} from './_f_glutes_core_neck.js';
import {plank,palm,toes} from './_a_press.js';
export {toe,handOnHip,plank,palm,toes};
// D handles whose straps meet on the back-of-hand side, so the cable runs over the forearm (off) instead of through it
export function handlesUp(T,{keys=['L','R'],off=.8,len=1.75,band=false}={}){const h=keys.map(()=>({g:link(.17,dark),a:link(.055,steel),b:link(.055,steel),c:link(.075,steel)}));
 return ()=>keys.forEach((n,i)=>{const s=n==='L'?1:-1,o=out[n],q=h[i],a=o.G.clone().addScaledVector(o.k,.64),b=o.G.clone().addScaledVector(o.k,-.64),pm=o.f.clone().cross(o.k).multiplyScalar(s),P=T(s),R=o.G.clone().addScaledVector(o.f,-len).addScaledVector(pm,-off);q.g.set(a,b);q.a.set(a,R);q.b.set(b,R);q.c.set(R,P)})}
// one cable column on side s
export function column1({X=8.5,Z=-1.2,H=18,py=12.6,s=1,travel=4.2}={}){const t=tower({x:X*s,z:Z,h:H,w:3.4,travel});t.rotation.y=Math.PI/2;pulley(V(s*(X-1.15),py,Z),V(0,0,1),.45);add(box(.7,.9,2.5),steel,V(s*(X-.55),py,Z));for(const q of [1,-1])add(box(.55,.3,.16),steel,V(s*(X-.95),py,Z+.22*q));
 return {P:()=>V(s*(X-1.45),py+.3,Z),set:r=>t.set(r),rects:[[X*s,Z,1.2,4.8]]}}
// push-up from the knees. sh: shoulder height, sag: hips dropped, j: hips still back over the knees (setup)
export function kneePlank({zk=-3.6,sh,sx=.95,sag=0,j=0,arm,clav,neck=-14,head=-8}){const LT=DIM.LT,ky=.56,SH=5.4;let b=(sh-ky)/(LT+SH),P,pt;
 const leg=(H,s)=>({A:V(sx*s,.80,zk-DIM.LS+.03),pole:V(0,-1,.35),foot:rot(Y1,s*2).multiply(rot(X1,158))});
 for(let i=0;i<10;i++){const an=Math.asin(b),th=lerp(an-13*D*sag,68*D,j);P=V(0,Math.max(1.28,ky+Math.sin(th)*LT),zk+Math.cos(th)*LT);const u=Math.asin(Math.max(-1,Math.min(1,(sh-P.y)/SH))),sp=-26*sag+6*j;pt=90-u/D-(sag?sp*.62:0);
  pose({pelvis:P,pitch:pt,spine:sp,neck:neck-6*sag+4*j,head,clav,arm,leg});b+=(sh-out.L.S.y)/(LT+SH)*(i<9?1:0)}
 return {P,pt}}
