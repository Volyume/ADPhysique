import {pose,V,D,lerp,ss,rot,X1,palm,toes,out,DIM,thumbFlat,footAlong,hipIK} from './_wH.js';
import {startLive} from './_wF.js';
const gx=2.35,Z=1.0,R=5.12,TZ=-2.1;
// 0 crouched with the hands planted, .35 shoulders ahead of the hands, 1 hips as high as the shoulders with the knees tucked
const ph=t=>t<.1?0:t<.8?.35*ss(.1,.8,t):t<1.6?.35+.65*ss(.8,1.6,t):t<3.3?1-.02*Math.sin(Math.PI*(t-1.6)/1.7*2)**2:t<4.0?1-.65*ss(3.3,4.0,t):t<4.6?.35*(1-ss(4.0,4.6,t)):0;
startLive({primary:'chest',secondary:['front_delts','abs'],cam:[30,6,15],cam2:[-27,9,22],setup:{cam:[30,6,15]},samples:[0,.35,.7,1],views:[0,.35,1],phase:ph,follow:0,rects:[[gx,Z,1.1,2],[-gx,Z,1.1,2]],fault:{red:['hips','shoulders'],cam:[36,5,5],phase:u=>u<.15?[.35*ss(0,.15,u),0,1]:u<.30?[.35+.65*ss(.15,.30,u),ss(.17,.32,u),1]:u<.50?[1,ss(.17,.32,u),1]:u<.68?[1,1-ss(.5,.68,u),1]:u<.78?[1,0,0]:u<.90?[1-.65*ss(.78,.90,u),0,0]:[.35*(1-ss(.90,.99,u)),0,0]},
 update(r,M){const x=M.bad,j=1-M.set,a=Math.min(1,r/.35),b=Math.max(0,(r-.35)/.65),w=ss(0,1,b),Sz=lerp(lerp(.55,1.75,a),2.35,b)-1.2*x-1.0*j,wz=Z-.9,Sy=Math.sqrt(R*R-(Sz-wz)**2)+.16-.05*j;
  const pt=lerp(lerp(46,58,a),81,w)-31*x-4*j,sp=lerp(26,30,w),phi=lerp(38,58,a)-6*j;let P=V(0,Sy-3.6,Sz-4);
  for(let i=0;i<7;i++){pose({thumb:{L:0,R:0},pelvis:P,pitch:pt,spine:sp,neck:lerp(-24,-34,w)+14*x,head:-12,clav:{e:2,p:14},arm:(S,s)=>({...palm(gx,Z,s,-22),pole:V(.5*s,.1,-1)}),leg:(H,s)=>{const t=toes(V(.85*s,.12,TZ),phi,s),pole=V(.10*s,lerp(.9,-.1,w),1);if(!(w>0))return {A:t.A,foot:t.foot,pole};
    const th=lerp(40,14,x)*D,sh=lerp(9,24,x)*D,K=H.clone().add(V(.02*s,-Math.sin(th)*DIM.LT,Math.cos(th)*DIM.LT)),A1=K.clone().add(V(0,-Math.sin(sh)*DIM.LS,-Math.cos(sh)*DIM.LS)),A=t.A.clone().lerp(A1,w).add(V(0,.3*Math.sin(Math.PI*w),0)),k=hipIK(H,A,pole),f=footAlong(k,A,pole,38);return {A,pole,foot:t.foot.clone().slerp(f,w)}}});P.add(V(0,Sy-out.L.S.y,Sz-out.L.S.z))}thumbFlat()}});
