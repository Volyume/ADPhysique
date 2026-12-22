import {start,pose,V,D,lerp,ss,fk,dir,DIM,link,box,add,rod,steel,chrome,dark,out,THREE} from './_wF.js';
const an=V(0,20.4,5.2),strap=new THREE.MeshStandardMaterial({color:'#57534b',roughness:.9}),PX=-5.2;
add(box(.6,21,.6),steel,V(PX,10.6,an.z));add(box(6.2,.6,.6),steel,V(PX/2+.2,21.1,an.z));add(box(.7,.45,5.6),steel,V(PX,.24,an.z));add(box(2.4,.45,.7),steel,V(PX,.24,an.z));rod(V(PX,18.6,an.z),V(PX+2.3,20.9,an.z),.2,steel);const rg=add(new THREE.TorusGeometry(.28,.07,12,30),chrome,V(0,20.6,an.z));
const F=[0,1].map(()=>({m:link(.075,strap),a:link(.06,strap),b:link(.06,strap),h:link(.16,dark)})),L=DIM.LT+DIM.LS-.04,A0=V(0,.71,1.6);
// body leaning back by t degrees with the arm raised by ph from the trunk
function body(t,r,x,j=0,at=null){const H=V(0,A0.y+L*Math.cos(t*D),A0.z-L*Math.sin(t*D)),ph=lerp(98,163,r)+t,xo=lerp(-.12,.40,r);
 pose({pelvis:H,pitch:-t+10*j,spine:8*j,neck:4+6*j,clav:{e:lerp(2,18,r),p:lerp(7,0,r)},leg:(h,s)=>({A:V(1.05*s,A0.y,A0.z),pole:V(.08*s,0,1)}),
  arm:(S,s)=>{if(at&&j>0){const d=S.clone().sub(an).normalize(),G=an.clone().addScaledVector(d,at);G.x=s*1.05;return {G,k:V(-s,.25,0),pole:V(.7*s,-1,-.3)}}
   return fk(S,s,{u:dir(s,ph-16*x,xo+.12*x),fa:dir(s,ph+62*x,xo-.45*x),g:lerp(178,115,r)})}});}
let LR=0;{body(37,0,0);LR=out.L.G.distanceTo(an)}
start({secondary:['traps'],cam:[31,6,14],cam2:[26,6,-27],setup:{cam:[31,5,15]},rects:[[PX,an.z,.8,5.6]],fault:{red:['elbows','biceps'],cam:[31,6,14]},update(r,M){const j=1-M.set,x=M.bad;
 if(j>0)body(lerp(37,17,j),0,0,j,LR);else{let a=2,b=60;for(let i=0;i<22;i++){const t=(a+b)/2;body(t,r,x);out.L.G.distanceTo(an)>LR?b=t:a=t}}
 ['L','R'].forEach((k,i)=>{const o=out[k],f=F[i],p=o.G.clone().addScaledVector(o.k,.62),q=o.G.clone().addScaledVector(o.k,-.62),J=o.G.clone().addScaledVector(an.clone().sub(o.G).normalize(),1.7);f.h.set(p,q);f.a.set(p,J);f.b.set(q,J);f.m.set(J,an.clone().add(V(0,-.1,0)))})}});
