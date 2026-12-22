import {start,pose,V,D,X,lerp,ss,clamp,rot,palm,tip,openHands,thumbFlat,DIM,out,win} from './_wJ.js';
// two crawl strides forward, two back again: opposite hand and foot travel together, knees just off the floor
const ST=1.5,HX=2.1,FX=1.15,Hz0=4.3,Tz0=-5.35,T0=.12,N=8,d=(4.6-T0)/N;
// pair a = left hand + right foot, pair b = right hand + left foot. each pair moves in its own half steps
const goal=k=>[0,1,1,2,2,1,1,0,0][k],goalB=k=>[0,0,1,1,2,2,1,1,0][k];
const pos=(t,g)=>{const u=clamp((t-T0)/d,0,N),i=Math.min(N-1,Math.floor(u)),f=u-i,a=g(i),b=g(i+1),e=ss(.05,.95,f);return {z:lerp(a,b,e)*ST,y:a!==b?Math.sin(Math.PI*e):0}};
start({primary:'abs',secondary:['front_delts','quads'],cam:[27,5,18],cam2:[-27,8,16],setup:{cam:[27,5,18]},follow:0,phase:t=>t<=0||t>=4.7?0:t/4.7,samples:[0,.15,.3,.45,.6],views:[0,.17,.4],fault:{red:['hips','lower_back'],cam:[31,6,7],phase:u=>u>=.99?[0,0,0]:[u,ss(.04,.2,u)*(1-ss(.5,.66,u)),1]},rects:[[0,0,2.6,6]],
 update(r,m){const b=m.bad,q=1-m.set,t=r*4.7,A=pos(t,goal),Bp=pos(t,goalB),c=(A.z+Bp.z)/2,wob=(Bp.y-A.y),S=V(0,5.35,Hz0+c-.1),up=2.5*b,H=V(.06*wob+.55*b*wob,lerp(4.75,4.15,q)+up,S.z-lerp(5.3,5.25,q)+.6*b+.0);
  const P={roll:-1.2*wob-13*b*wob,twist:9*b*wob,spine:lerp(3,8,b),neck:-14,head:-10,clav:{p:6},...openHands,
   arm:(s0,s)=>{const o=s>0?A:Bp,p=palm(HX,Hz0+o.z,s,3);p.G.y+=.75*o.y;return {...p,pole:V(.35*s,.1,-1)}},
   leg:(h,s)=>{const o=s>0?Bp:A,phi=lerp(58,70,q),g=tip(V(s*FX,.12+.55*o.y,Tz0+o.z),phi,s);return {...g,pole:V(.12*s,-.6,1)}}};
  let pt=80;for(let i=0;i<10;i++){pose({...P,pelvis:H,pitch:pt});const M=out.L.S.clone().add(out.R.S).multiplyScalar(.5);pt+=(M.y-S.y)*9;H.z+=(S.z-M.z)*.9}thumbFlat()}});
