import {track,flat,mix,sortK,go,twice,faultSeq,T,LEN,thumbWrap} from './_k_ballistic.js';
import {pose,V,D,lerp,ss,clamp,rot,out,dumbbell,along,DIM} from '../kit.js';
import {toe,footShadows} from './_c_squat_hinge.js';
import {pikeHip} from './_wF.js';
import {THREE,scene} from '../kit.js';
const fm=scene.children.find(o=>o.isMesh&&o.geometry.type==='PlaneGeometry');let sh=null;
function shadow(ps){if(!sh){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.filter='blur(9px)';g.fillStyle='rgba(0,0,0,.75)';g.beginPath();g.roundRect(44,24,40,80,14);g.fill();const tx=new THREE.CanvasTexture(c);sh=ps.map((_,i)=>{const m=new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,toneMapped:false}),o=new THREE.Mesh(new THREE.PlaneGeometry(4.4,4.4),m);o.rotation.x=-Math.PI/2;o.position.y=.013+i*.001;o.userData.nofit=true;o.onBeforeRender=()=>{m.opacity=fm.material.opacity*o.userData.k};scene.add(o);return o})}
 ps.forEach((p,i)=>{sh[i].position.x=p.x;sh[i].position.z=p.z;sh[i].userData.k=clamp(1-(p.y-.6)/2.4);sh[i].visible=sh[i].userData.k>.01})}
const d=[dumbbell(),dumbbell()],DX=1.62,DZ=1.35,DY=.6;
// channels: sy,sz shoulder line, fz,fh,fl foot (place, heel, lift), fx stance, l1 hip to ankle length, arms: w weight of the hands on the floor, a angle, e reach, hx, kz
const HG={sy:6.3,sz:1.75,fz:-.75,fh:0,fl:0,fx:2.55,l1:5.7,sp:6,nk:-16,hd:-10};
const FL_={w:1,a:4,e:.985,hx:DX,ka:0},PL={sy:5.75,sz:1.45,fz:-11.95,fh:66,fl:0,fx:1.15,l1:7.93,sp:0,nk:-18,hd:-10},DN={...PL,sy:2.05,sz:2.1,fh:72,nk:-24,hd:-12};
const HK={sy:9.2,sz:2.5,fz:-.75,fh:0,l1:6.7,sp:2,nk:-14,hd:-8,w:0,a:-30,e:.98,hx:.98,ka:0},UP={sy:13.95,sz:-.55,fz:-.75,fh:0,l1:7.93,sp:0,nk:0,hd:0};
const TOP={...UP,a:178,e:.985,hx:2.3,ka:180,ce:15},K=track([[0,{...HG,...FL_,ce:0}],[.12,{...HG,...FL_}],
 [.30,{sy:6.0,sz:1.6,fz:-6.2,fl:.8,fh:40,fx:1.9,l1:7.0}],[.50,{...PL}],[.62,PL],[1.02,DN],[1.12,DN],[1.50,PL],[1.56,PL],[1.76,{sy:6.0,sz:1.6,fz:-6.0,fl:.9,fh:40,fx:1.9,l1:7.0}],[1.98,{...HG,w:1}],[2.08,{w:1}],
 [2.32,HK],[2.40,{...HK,a:-32}],[2.62,{sy:12.4,sz:.6,l1:7.6,nk:-4,hd:-2,a:40,e:.95,hx:1.15,ka:32}],[2.76,{...UP,fh:7,a:92,e:.93,hx:1.45,ka:92,ce:4}],[2.92,{fh:3,a:140,e:.94,hx:1.95,ka:142,ce:10}],[3.08,{...TOP,fh:0}],[3.45,TOP],
 [3.75,{...UP,a:152,e:.40,hx:2.9,ka:176,ce:2}],[3.98,{sy:13.2,sz:.1,l1:7.7,a:40,e:.70,hx:2.2,ka:60,ce:0}],[4.18,{sy:11,sz:1.4,l1:6.9,a:14,e:.97,hx:1.75,ka:10,w:0,nk:-10,hd:-6}],[4.42,{...HG,w:1,a:4,hx:DX,ka:0}],[4.7,{...HG,...FL_,ce:0}]]);
// rushed: the feet are still landing and the back rounds while the weights are already pulled up
const B_=track([[0,{...HG,...FL_,ce:0}],[1.5,PL],[1.56,PL],[1.72,{sy:6.1,sz:1.8,fz:-6.6,fl:.9,fh:46,fx:1.7,l1:7.3,sp:14}],[1.95,{sy:6.2,sz:1.4,fz:-3.7,fl:.0,fh:44,fx:1.6,l1:6.6,sp:44,nk:4,hd:4,w:1}],[2.0,{w:.0,a:0}],[2.35,{sy:10.0,sz:.9,fz:-3.2,fh:34,fx:1.7,l1:6.5,sp:46,nk:6,hd:6,a:30,e:.97,hx:1.35,ka:20,w:0}],[2.45,{sy:10.0,sz:.9,fz:-3.2,fh:34,fx:1.7,l1:6.5,sp:46,a:32,e:.97,hx:1.35,ka:22,w:0}],[4.7,{...HG,...FL_}]]);
const ST_=flat({sy:13.72,sz:.0,fz:-.75,fh:0,fl:0,fx:2.55,l1:7.93,sp:4,nk:14,hd:8,w:0,a:4,e:.97,hx:2.9,ka:0,ce:-1,c:.3});let keep=null;
go({primary:'front_delts',secondary:['chest','quads','triceps','abs'],cam:[31,7,14],cam2:[-29,8,17],setup:{cam:[29,7,19]},follow:0,phase:twice,times:[0,.3,.5,1.02,1.8,2.3,2.76,3.1,3.75],
 fault:{red:['lower_back','upper_back'],cam:[34,6,8],phase:faultSeq([[.12,1.55,1.6],[1.55,2.35,.9,0,1],[2.35,2.45,1.2,1,1],[2.44,2.40,.9,1,0],[2.40,3.2,1.1],[3.2,4.45,1.4]])},update(t,m={set:1,bad:0}){const q=1-m.set;let p=K(t);if(m.bad>0)p=mix(p,B_(t),m.bad);if(q>0)p=mix(p,ST_,q);p.c??=1;
  const f=s=>{const o=toe(V(p.fx*s,.71,p.fz),s,p.fh,8*s*(1-clamp(p.fh/40)));o.A.y+=p.fl;return o},a=f(1).A;const h=pikeHip(a,V(0,p.sy,p.sz),p.l1);let P=h.H,pt=h.pitch;
  for(let i=0;i<3;i++){pose({pelvis:P,pitch:pt-p.sp*.45,spine:p.sp,neck:p.nk,head:p.hd,clav:{e:p.ce||0,p:lerp(2,6,p.w)},arm:(S,s)=>{const dx=p.hx*s-S.x,Lg=LEN*p.e,rr=Math.sqrt(Math.max(.05,Lg*Lg-dx*dx)),an=p.a*D,G=V(p.hx*s,S.y-rr*Math.cos(an),S.z+rr*Math.sin(an)),F=V(DX*s,DY,DZ),k=p.ka*D;
     if(q<=0||p.w>0)G.lerp(F,clamp(p.w));if(q>0){G.z+=1.1*Math.sin(Math.PI*q)}const v=G.clone().sub(S),l=v.length();if(l>LEN)G.copy(S).addScaledVector(v,LEN/l);
     const up=ss(120,175,p.a);return {G,k:V(-.12*s-.75*up*s,Math.sin(k),Math.cos(k)),pole:V(lerp(.8,1,up)*s,lerp(.15,-.3,up),lerp(-1,.35,up)),curl:q>0?lerp(1,.3,clamp(q*5)):1}},
    leg:(H,s)=>{const o=f(s);return {...o,pole:V(.28*s*(p.fx>2?1:.2),p.fh>50?-.9:.12,1)}}});P=P.clone().add(V(0,p.sy-out.L.S.y,p.sz-out.L.S.z).multiplyScalar(i<2?1:0))}
  ['L','R'].forEach((k,i)=>{thumbWrap(k,q>0?0:1);if(q>0||t<=0){d[i].position.set(DX*(i?-1:1),DY,DZ);d[i].quaternion.setFromUnitVectors(V(1,0,0),V(0,0,1))}else along(d[i],out[k].G,q>0?V(0,0,1):p.w>.98?V(0,0,1):out[k].k)});
  footShadows();shadow(d.map(o=>o.position))}});
