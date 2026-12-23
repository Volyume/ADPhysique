import {lerp,ss,V,out,tower,pulley,link,box,add,rod,steel,dark,chrome,vinyl,THREE} from './_wM.js';
import {start,poseN,X,Y,Z} from './_wMneck.js';
import {armMix,win,handsFwd,plant} from './_f_glutes_core_neck.js';
// four-way neck machine turned side on: the pad swings on a lever about a shaft behind the neck
const SY=4.7,HY=SY+.85,PV=V(0,HY+6.75,-2.35),ZT=-6.2;
add(box(3.2,.6,3.4,.26),vinyl(),V(0,SY-.3,.5));add(box(.9,SY-.6,.9),steel,V(0,(SY-.6)/2+.2,.2));add(box(.8,.42,9.5),steel,V(0,.24,-1.8));add(box(4.2,.42,.8),steel,V(0,.24,2.4));add(box(2.7,4.0,.6,.24),vinyl(),V(0,HY+2.1,-1.42));add(box(.7,PV.y+.4,.7),steel,V(0,(PV.y+.4)/2+.2,-3.0));add(box(.5,.5,.9),steel,V(0,HY+2.1,-2.1));
{const o=add(new THREE.CylinderGeometry(.5,.5,.9,36),dark,PV.clone().add(V(0,0,-.1)));o.rotation.x=Math.PI/2}
for(const s of [1,-1]){rod(V(1.0*s,SY-.75,1.0),V(2.35*s,SY-.75,1.0),.14,steel);rod(V(2.35*s,SY-.9,1.0),V(2.35*s,SY+1.65,1.15),.17,dark)}
const tw=tower({z:ZT,h:15.5,travel:1.3}),wh=add(new THREE.CylinderGeometry(.8,.8,.2,40),dark,V(0,PV.y,-3.5));wh.rotation.x=Math.PI/2;add(box(.5,.5,2.4),steel,V(0,PV.y-.9,-4.6));{const top=V(0,14.9,ZT+.6);pulley(top,Z,.4);link(.05,dark).set(V(-.8,PV.y,-3.55),V(-.4,14.9,ZT+.7))}
const pad=add(box(.55,1.4,1.7,.24),vinyl()),L=[link(.17,steel),link(.17,steel),link(.15,steel)],el=[0,1].map(()=>add(new THREE.SphereGeometry(.18,18,14),steel));
start({cam:[15,5,34],cam2:[-19,6,31],setup:{cam:[15,5,34]},fault:{red:['neck'],cam:[8,6,34]},rects:[...tw.rects,[0,-1.8,.8,9.5],[0,2.4,4.2,.8]],update(r,m){const b=m.bad,q=1-m.set,go=(b,q)=>{const N={tilt:lerp(0,38,r)*(1-.8*b)-9*q,turn:46*b*r,nod:0};
  const P={thumb:null,pelvis:V(0,HY,0),pitch:-3,clav:{e:-1},arm:(S,s)=>armMix(win(q,.1,.7),handsFwd(HY+1.0,2.2)(S,s),{G:V(2.35*s,SY+1.0,1.1),k:V(0,1,.08),f:V(0,-.25,1),pole:V(.45*s,-.3,-1)},V(.8*s,.3,0)),leg:(H,s)=>plant(q,s,{A:V(1.5*s,.71,3.7),pole:V(.12*s,1,.7)},1.3,.4,[0,.35],[.2,.55])};return poseN(P,N)};
 const h=b?null:go(0,q),t=lerp(0,38,r)*(1-.8*b);let c,d;{const g=go(0,0);if(b){const N0=g;}c=g.p(1.13,8.5,.50);d=g.d(1,0,0)}
 // with the fault the pad stops where the head's side still meets it
 if(b){const h1=go(b,0);const e=h1.p(0,8.5,.52);d=V(Math.cos(t*Math.PI/180),-Math.sin(t*Math.PI/180),0);c=e.clone().addScaledVector(d,1.13+.28*b*r)}else go(0,q);
 pad.position.copy(c);pad.quaternion.setFromUnitVectors(X,d);const a=c.clone().addScaledVector(d,.45),u=PV.clone(),k=V(a.x,a.y,PV.z);L[0].set(u,k);L[1].set(k,a);L[2].set(a,c);el[0].position.copy(k);el[1].position.copy(a);tw.set(r*(1-.7*b))}});
