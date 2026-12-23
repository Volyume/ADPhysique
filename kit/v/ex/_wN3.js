// suspension trainer raises, flys and face pulls: the body leans back about the heels, the straps keep their length
import {start,pose,V,D,X,Y,lerp,ss,clamp,rot,DIM,out,box,add,rod,steel,chrome,THREE,Q} from './_wN.js';
import {trxHandles} from './_wC.js';
// arm from two directions. u upper arm, f forearm, k thumb, all world; el: elbow direction for a nearly straight arm
export function armD(S,s,{u,f,k,el,curl=1}){u=u.clone().normalize();f=f.clone().normalize();k=k.clone().addScaledVector(f,-k.dot(f)).normalize();const pm=f.clone().cross(k).multiplyScalar(s),bent=1-u.dot(f);
 return {G:S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF+DIM.GR).addScaledVector(pm,DIM.GP),f,k,curl,pole:bent>.02||!el?u.clone().multiplyScalar(DIM.LUP).addScaledVector(f,-DIM.LF).normalize().add(el?el.clone().multiplyScalar(.15):V(0,0,0)):el}}
export const arcD=(a,b,t)=>{a=a.clone().normalize();b=b.clone().normalize();const w=a.angleTo(b);return w<.01?a.lerp(b,t).normalize():a.multiplyScalar(Math.sin((1-t)*w)/Math.sin(w)).addScaledVector(b,Math.sin(t*w)/Math.sin(w)).normalize()};
// arms(s,r,x) -> {u,f,k,el} in the frame of the trunk (x out to the figure's left, y up the spine, z out of the chest). clav(r,x) -> {e,p}
export function trx({arms,clav=(r)=>({e:lerp(2,6,r),p:lerp(7,-10,r)}),t0=42,zf=-3.4,yb=20.4,za=5.2,gx=1.05,sag=0,foot=1.05,...o}){const an=V(0,yb,za),PX=-5.6,L=13.33,h=trxHandles(an);
 add(box(.6,yb+.6,.6),steel,V(PX,yb/2+.3,za));add(box(-PX+1.2,.6,.6),steel,V(PX/2+.4,yb+.7,za));add(box(.7,.45,6),steel,V(PX,.24,za));add(box(2.6,.45,.7),steel,V(PX,.24,za));rod(V(PX,yb-1.8,za),V(PX+2.4,yb+.5,za),.2,steel);const rg=add(new THREE.TorusGeometry(.28,.07,12,30),chrome,V(0,yb+.2,za));
 const ft=t=>Math.max(0,t)*.55,ank=t=>{const f=ft(t)*D;return V(0,.71*Math.cos(f)+.62*Math.sin(f)-.02*Math.min(1,f*5),zf)};
 const body=(t,r,x,j,at)=>{const A=ank(t),H=A.clone().add(V(0,Math.cos(t*D),-Math.sin(t*D)).multiplyScalar(DIM.LT+DIM.LS-.04)),R=rot(X,-t+3*j);
  pose({pelvis:H,pitch:-t+3*j,spine:7*j,neck:5+5*j,head:2,clav:clav(r,x),leg:(h_,s)=>({A:V(foot*s,A.y,A.z),pole:V(.08*s,0,1),foot:rot(X,-ft(t))}),
   arm:(S,s)=>{const a=arms(s,r,x),w=q=>q.clone().applyQuaternion(R),o_=armD(S,s,{u:w(a.u),f:w(a.f),k:w(a.k),el:w(a.el||V(.3*s,-1,-.2))});if(at){const d=o_.G.clone().sub(an).normalize(),G=an.clone().addScaledVector(d,at);return {G,k:o_.k,pole:V(.55*s,-1,-.3)}}return o_}})};
 body(t0,0,0,0);const LR=out.L.G.distanceTo(an),memo=new Map();
 start({rects:[[PX,za,.8,6],[PX+.9,za,2.6,.7]],...o,update(r,m){const j=1-m.set,x=m.bad;
  if(j>0)body(t0-15*j,0,0,j,LR);else{const key=r.toFixed(4)+'|'+x.toFixed(4);let t=memo.get(key);if(t==null){let a=-6,b=62;for(let i=0;i<18;i++){t=(a+b)/2;body(t,r,x,0);out.L.G.distanceTo(an)>LR?b=t:a=t}memo.set(key,t)}body(t,r,x,0)}
  h[0].set(out.L);h[1].set(out.R)}})}
