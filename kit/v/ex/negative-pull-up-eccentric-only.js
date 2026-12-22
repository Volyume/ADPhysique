import {start,pullstation,pu,V,lerp,ss,keys,box,add,rod,steel,dark,THREE,rot} from './_wA.js';
// r 0..1 lowers from the top to a full hang, 1..2 steps back onto the box and stands up to the top again (2 = 0)
const y=20.6,TOP=6.15,BZ=2.75,rects=pullstation({y});
const wood=new THREE.MeshStandardMaterial({color:'#6d6a62',roughness:.9});add(box(4.6,TOP-.2,3.4,.08),wood,V(0,(TOP-.2)/2,BZ));add(box(4.7,.2,3.5,.06),dark,V(0,TOP-.1,BZ));
const ph=t=>{t-=.08;if(t<=0)return 0;if(t<2.85){const u=t/2.85;return .85*u+.15*ss(0,1,u)}if(t<4.6)return 1+ss(2.95,4.6,t);return 0},E=ph;
const fph=u=>{const T=[[.05,.12,0,1],[.12,.26,1,1],[.26,.44,1,2]];const b=ss(.03,.08,u)*(1-ss(.27,.36,u));if(u<.05)return [0,b,1];if(u<.12)return [Math.min(1,(u-.05)/.07)**1.6,b,1];if(u<.26)return [1,b,1];if(u<.44)return [1+ss(.26,.44,u),b,1];if(u<.47)return [0,0,0];if(u<.80){const v=(u-.47)/.33;return [.85*v+.15*ss(0,1,v),0,0]}if(u<.985)return [1+ss(.81,.985,u),0,0];return [0,0,0]};
const X=V(1,0,0);
start({primary:'back',secondary:['biceps'],first:'lower',samples:[0,.25,.5,.75,1,1.4,1.7],phase:ph,follow:0,cam:[-24,4,-27],cam2:[31,5,-13],setup:{cam:[-34,4,5]},fault:{red:['shoulders','elbows'],phase:fph},rects:[...rects,[0,BZ,4.7,3.5]],update(r,m){const q=1-m.set;if(q)r=2-.62*q;
 const up=r>1?r-1:0,h=r<=1?1-r:ss(.2,1,up)*.93+.07*ss(.2,1,up),A0=V(1.05,TOP+.71,1.7); // h: 1 at the top, 0 hanging
 const on=r<=1?1-ss(.01,.11,r):ss(.02,.34,up);
 pu(h,{y,gx:2.95,bot:.05,m:{set:1,bad:m.bad,f:0},rush:.25,mod:P=>{if(up){P.pelvis.z+=-.35*Math.sin(Math.PI*up);P.pitch+=8*Math.sin(Math.PI*up)}},
  leg:(H,s,o)=>{const w=on,l=Math.sin(Math.PI*w);const B=V(A0.x*s,A0.y,A0.z),wy=ss(0,.65,w),wz=ss(.35,1,w),A=V(lerp(o.A.x,B.x,w),lerp(o.A.y,B.y,wy)+.55*l,lerp(o.A.z,B.z,wz));o.A=A;o.pole=V(.12*s,.15*w,1);o.foot=rot(X,38*(1-w)+(r>1?-12:14)*l);return o}})}});
