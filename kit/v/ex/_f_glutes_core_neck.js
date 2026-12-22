import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,bench,tower,pulley,link,box,add,rod,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi,mir} from '../kit.js';
import {win,armMix,legMix,onBall,toes,onThigh,bounceP} from './_d_leg_machines.js';
export {win,armMix,legMix,onBall,toes,onThigh};
export * from '../kit.js';
export const X=V(1,0,0);
// body-local offset (up y, front z, from the hip centre) turned by a pitch in degrees
export const tk=(y,z,p)=>{p*=D;return V(0,y*Math.cos(p)-z*Math.sin(p),y*Math.sin(p)+z*Math.cos(p))};
// back profile of the trunk, relative to the hip centre
const BACK=[[-.4,-.8],[0,-.93],[.45,-1.07],[.85,-1.1],[1.25,-1.07],[1.65,-.96],[2.9,-.92],[3.7,-1.04],[4.45,-1.1],[4.85,-1.13],[5.25,-1.12],[5.65,-.99],[6.05,-.8]];
export const layY=p=>-Math.min(...BACK.map(([y,z])=>tk(y,z,p).y));   // hip height with the back on the floor
// neck + head flexion which rests the skull on a surface at height fl
export const headRest=(H,p,fl=0,sp=0)=>{const h=H.y+tk(6.4,-.11,p).y-fl;let d=0;for(let i=0;i<30;i++)d+=(h-(1.6*Math.sin(d)+.59*Math.cos(d)))*.4;const t=(-90-d/D)-p;return {neck:t/2,head:t/2}};
export const hipIK=(H,A,pole)=>{const v=A.clone().sub(H),d=Math.min(v.length(),DIM.LT+DIM.LS-.015),n=v.normalize(),c=(DIM.LT**2+d*d-DIM.LS**2)/(2*DIM.LT*d),p=pole.clone().addScaledVector(n,-pole.dot(n)).normalize();return H.clone().addScaledVector(n,c*DIM.LT).addScaledVector(p,Math.sqrt(1-c*c)*DIM.LT)};
// a load lying in the hip crease: touches the lower belly and the thighs. off = distance from the bone lines
export const crease=(H,p,A,pole,off,tmin=.35)=>{const K=hipIK(V(H.x+A.x*.55,H.y,H.z),A,pole),u=tk(1,0,p),n=tk(0,1,p),t=K.sub(H).setX(0).normalize(),psi=Math.acos(clamp(u.dot(t),-1,1));
 const w=off/Math.tan(Math.min(psi,Math.PI-.02)/2),y=tmin+(w-tmin+Math.sqrt((w-tmin)**2+.03))/2;return H.clone().addScaledVector(u,y).addScaledVector(n,off)};
// k (thumb) from finger direction and palm normal
export const thumb=(f,pm,s)=>pm.clone().cross(f).multiplyScalar(s).normalize();
export const flatHand=(S,s,dx=1.35,dz=5.3,y=.02)=>({G:V(S.x+dx*s,y,S.z+dz),f:V(.12*s,-.03,1),k:V(-s,0,.12),pole:V(s,.25,-.1),curl:.12});
// free leg by angles: th = thigh forward from straight down, kn = knee bend, ab = out to the side (deg), pf = pointed toe
export const fk=(H,s,th,kn,ab=0,pf=0)=>{const R=rot(V(0,0,1),s*ab),d=a=>V(0,-Math.cos(a*D),Math.sin(a*D)).applyQuaternion(R),K=H.clone().addScaledVector(d(th),DIM.LT),A=K.clone().addScaledVector(d(th-kn),DIM.LS-.01);
 return {A,pole:V(0,Math.sin(th*D),Math.cos(th*D)).applyQuaternion(R),foot:R.multiply(rot(X,-(th-kn)+pf)),K}};
// map a rest-pose point / direction with a solved bone
export const bp=(n,x,y,z)=>{const b=B[bi[n]];return V(x,y,z).sub(b.h).applyQuaternion(b.R).add(b.p)};
export const bd=(n,x,y,z)=>V(x,y,z).applyQuaternion(B[bi[n]].R);
// predicted head (usable inside the arm callback, before the neck is solved)
export const headF=(neck,head)=>{const c=B[bi.spine01],n=B[bi.neck01],h=B[bi.head],R1=c.R.clone().multiply(rot(X,neck)),p1=n.h.clone().sub(c.h).applyQuaternion(c.R).add(c.p),p2=h.h.clone().sub(n.h).applyQuaternion(R1).add(p1),R2=R1.clone().multiply(rot(X,head));
 return {p:(x,y,z)=>V(x,y,z).sub(h.h).applyQuaternion(R2).add(p2),d:(x,y,z)=>V(x,y,z).applyQuaternion(R2)}};
// hands resting lightly behind the head, elbows wide
export const behindHead=(neck,head)=>(S,s)=>{const h=headF(neck,head),f=h.d(-s*.62,.62,-.35).normalize(),pm=h.d(-s*.55,-.05,.83);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:h.p(s*.66,8.2,-.30),f,k:thumb(f,pm,s),pole:h.d(s,0,.12),curl:.2}};
export const handsFwd=(y,z,x=1.5)=>(S,s)=>({G:V(x*s,y,z),f:V(-.1*s,-.2,1),k:V(-s,0,.1),pole:V(s,-.5,-.4),curl:.25});
export const cyl=(r,l,m,parent=scene,p=null)=>{const o=add(new THREE.CylinderGeometry(r,r,l,40),m,p,parent);o.rotation.z=Math.PI/2;return o};
export const bodyShadow=[[0,-2.6,3.4,6.2],[0,-6.7,1.5,2.2]];

// ---- floor glute bridge. load: null | 'bar' | 'db'; single: one leg held out straight
// feet planted one after the other during the setup, from further out (dz)
export const plant=(q,s,T,dz=2.3,lift=.7,a=[.05,.42],b=[.35,.72])=>legMix(s>0?win(q,...a):win(q,...b),s,{A:T.A.clone().add(V(0,0,dz)),pole:T.pole,foot:T.foot},T,lift);
// pushing through the toes: heels lifted by deg
export const onToes=(b,s,T,deg=30)=>{toes(-deg*b*.96);if(!b)return T;return {...T,...onBall(T.A,s,deg*b)}};
// n quick swings with the mistake, then one slow clean rep
export const swingP=(n=2,amp=1)=>u=>{if(u>=.52)return [bounceP()(u)[0],0,0];const t=u/.52;return [amp*Math.sin(Math.PI*n*t)**2,ss(0,.1,t)*(1-ss(.88,1,t)),1]};
export function bridge({load=null,single=false,cam,cam2=[31,9,-13],scam,red}){
 const az=3.35,ax=1.35,top=single?24:26,sh0=-5.4,ld=load==='bar'?barbell({plates:[[2.25,.42]],half:9.6,grip:6.4}):load==='db'?dumbbell({r:.78,w:.75,h:2.0}):null;
 if(load==='bar')cyl(.36,3.8,vinyl(),ld);
 const rects=[...bodyShadow];
 start({primary:'glutes',secondary:load==='x'?[]:['hamstrings'],cam,cam2,setup:{cam:scam||cam},fault:{red:red||(single?['hips','lower_back']:['ankles','calves'])},rects,update(r,m){const b=m.bad,q=1-m.set,tl=single?17*b:0;
  const p=-90-lerp(0,top,r),H=V(0,layY(p),0);H.z=sh0-tk(5.4,-1,p).z+tk(5.4,-1,-90).z+5.4;const A=V(ax,.71,az),pole=V(.12,1,.25);
  const N=headRest(H,p),G=ld&&crease(H,p,A,pole,load==='bar'?1.27:1.6,load==='bar'?.35:.75);
  pose({pelvis:H,pitch:p,roll:tl,twist:tl,spine:14*q,neck:N.neck+(load?16:22)*q,head:N.head+14*q,arm:(S,s)=>load==='bar'?{G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.35,0)}:load==='db'?handsOnDb(G,p,s):flatHand(S,s),
   leg:(h,s)=>{const T={A:V(ax*s,.71,az),pole:V(.12*s,1,.25)};if(single&&s<0)return legMix(win(q,.45,1),s,T,fk(h,-1,90+lerp(38,26,r)-13*b,5+8*b,2-6*b,20),.5);return onToes(single?0:b,s,plant(q,s,T,2.4),32)}});
  if(ld)ld.position.copy(G);if(load==='db')ld.quaternion.copy(rot(X,p+90));}});
}
export const handsOnDb=(G,p,s)=>({G:V(.52*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.35,-.2),curl:1}); // overhand on the handle

// ---- hip thrust over a bench edge. C = top front edge of the pad, the back rolls on it
export const TOP=3.95;
export function thrustPose(r,{fy=0,az=8.1,h0=1.55,ct=4.35}={}){
 const solve=p=>{const H=V(0,TOP,0).sub(tk(ct,-1.02,p));return H};let lo=-92,hi=-20;for(let i=0;i<30;i++){const m=(lo+hi)/2;if(solve(m).y>h0)lo=m;else hi=m}
 const p=lerp(lo,-91.5,r),H=solve(p);return {p,H,A:s=>V(1.45*s,.71+fy,az),pole:s=>V(.14*s,1,.25)}}
// lower back arched at the top: pelvis tipped forward, ribs flared, upper back still on the pad
export const thrustArch=(T,b,ct=4.35)=>{if(!b)return {...T,sp:0};const p=T.p+16*b,sp=-46*b,c=chain(p,sp)(ct+.46,-1.02+.26);return {...T,p,sp,H:V(0,TOP,0).sub(c)}};
export function crossBench(){const g=new THREE.Group();scene.add(g);add(box(9.6,.6,2.8,.24),vinyl(),V(0,TOP-.3,-1.4),g);add(box(8.4,.45,.7),steel,V(0,TOP-.85,-1.4),g);for(const s of [1,-1]){add(box(.6,TOP-1.1,.6),steel,V(3.5*s,(TOP-1.1)/2+.3,-1.4),g);add(box(.7,.42,3.4),steel,V(3.5*s,.24,-1.4),g)}return [[3.5,-1.4,.7,3.4],[-3.5,-1.4,.7,3.4]]}
// foot following the shin: K knee, A ankle, pole knee direction, pf pointed toe
export const footAlong=(K,A,pole,pf=0)=>{const y=K.clone().sub(A).normalize(),z=pole.clone().addScaledVector(y,-pole.dot(y)).normalize(),x=y.clone().cross(z);return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)).multiply(rot(X,pf))};
// ankle cuff with a ring: set(knee,ankle,towards) returns the ring position
export function cuff(){const g=new THREE.Group();scene.add(g);add(new THREE.CylinderGeometry(.52,.47,.62,40),vinyl(),null,g);const ring=add(new THREE.TorusGeometry(.15,.04,12,28),chrome);g.set=(K,A,to)=>{const u=K.clone().sub(A).normalize(),c=A.clone().addScaledVector(u,.62);g.position.copy(c);g.quaternion.setFromUnitVectors(V(0,1,0),u);const d=to.clone().sub(c);d.addScaledVector(u,-d.dot(u)).normalize();const e=c.clone().addScaledVector(d,.62);ring.position.copy(e);ring.quaternion.setFromUnitVectors(X,d);return e.addScaledVector(d,.13)};return g}
export const handOnHip=(H,s,p=0)=>{const f=V(-s*.25,-.45,.85).normalize(),pm=V(-s,0,-.25);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:H.clone().add(tk(1.35,.45,p)).add(V(1.72*s,0,0)),f,k:thumb(f,pm,s),pole:V(s,.1,-.75),curl:.35}};
// ---- curled trunk. chain(p,sp)(y,z): a rest-pose trunk point (absolute rest y,z) relative to the hip centre with pelvis pitch p and spine flexion sp
const SPJ=[[1.32,.07],[2.19,-.25],[2.8,-.16],[3.4,-.24],[4.78,-.46]];
export const chain=(p,sp)=>{const js=[];let a=p,o=tk(.86,-.19,p);for(let i=0;i<5;i++){a+=sp/5;js.push([a,o.clone()]);if(i<4)o=o.clone().add(tk(SPJ[i+1][0]-SPJ[i][0],SPJ[i+1][1]-SPJ[i][1],a))}
 return (y,z)=>{let i=-1;for(let k=0;k<5;k++)if(y>SPJ[k][0]+.2)i=k;return i<0?tk(y-.46,z-.26,p):js[i][1].clone().add(tk(y-SPJ[i][0],z-SPJ[i][1],js[i][0]))}};
// hip centre with the back resting on y=fl and the upper-back point held at z=zu
export const layBent=(p,sp,fl=0,zu=-5.0)=>{const c=chain(p,sp),H=V(0,fl-Math.min(...BACK.map(([y,z])=>c(y+.46,z+.26).y)),0);H.z=zu-c(5.46,-.8).z;return H};
export const headRest2=(H,p,sp,fl=0)=>{const c=chain(p,sp),h=H.y+c(6.86,.15).y-fl;let d=0;for(let i=0;i<30;i++)d+=(h-(1.6*Math.sin(d)+.59*Math.cos(d)))*.4;const t=(-90-d/D)-p-sp;return {neck:t/2,head:t/2}};
// chest frame, usable inside the arm callback
export const chestF=()=>{const c=B[bi.spine01];return {p:(x,y,z)=>V(x,y,z).sub(c.h).applyQuaternion(c.R).add(c.p),d:(x,y,z)=>V(x,y,z).applyQuaternion(c.R),R:c.R.clone()}};
export const plateDisc=(r=1.5,w=.3)=>{const g=new THREE.Group();scene.add(g);const m=(R,W,mt)=>{const o=add(new THREE.CylinderGeometry(R,R,W,64),mt,null,g);o.rotation.x=Math.PI/2};m(r,w,plate);m(r*.86,w+.05,dark);m(r*.36,w+.08,plate);m(.26,w+.1,steel);return g}; // axis = local z
