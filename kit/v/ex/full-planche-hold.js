import {startLive,pose,V,D,lerp,ss,rot,X,palm,toes,out,DIM} from './_wF.js';
const L=DIM.LT+DIM.LS-.05,gx=2.5,T0=V(0,.12,-10.45);
// value 0 leaning on hands and toes .. .3 leant forward .. 1 body level
const ph=t=>t<.1?0:t<.9?.3*ss(.1,.9,t):t<1.7?.3+.7*ss(.9,1.7,t):t<3.2?1-.012*Math.sin(Math.PI*(t-1.7)/1.5*2)**2:t<4.0?1-.7*ss(3.2,4.0,t):t<4.6?.3*(1-ss(4.0,4.6,t)):0;
startLive({secondary:['chest','abs','triceps'],cam:[30,5,17],cam2:[-29,8,20],setup:{cam:[30,5,17]},samples:[0,.3,.65,1],phase:ph,rects:[[gx,1.4,1.2,2],[-gx,1.4,1.2,2]],fault:{red:['hips'],cam:[36,4,5],phase:u=>u<.16?[.3*ss(0,.16,u),0,1]:u<.30?[.3+.7*ss(.16,.30,u),ss(.17,.32,u),1]:u<.50?[1,ss(.17,.32,u),1]:u<.68?[1,1-ss(.5,.68,u),1]:u<.76?[1,0,0]:u<.88?[1-.7*ss(.76,.88,u),0,0]:[.3*(1-ss(.88,.99,u)),0,0]},
 update(r,M){const x=M.bad,j=1-M.set,a=Math.min(1,r/.3),b=Math.max(0,(r-.3)/.7);
  const Sz=lerp(lerp(2.2,2.95,a),3.45,b)-1.0*j,R=5.17,Sy=Math.sqrt(R*R-Sz**2)+.16,phi=lerp(60,82,a)-8*j,A0=toes(T0,phi,1).A;
  // hip on the line ankle - shoulder while the toes are down, then the legs come up level
  const d0=Math.atan2(Sy-A0.y,Sz-A0.z)/D,be=lerp(d0,-1,ss(0,1,b)),H=V(0,Sy-5.4*Math.sin(be*D),Sz-5.4*Math.cos(be*D));
  const up=16*x*b,Hx=V(0,H.y+5.4*(Math.sin((be+up)*D)-Math.sin(be*D))*1,H.z+5.4*(Math.cos(be*D)-Math.cos((be+up)*D)));if(up)Hx.y=Sy+5.4*Math.sin((up*1.35-be)*D);
  let P=x*b>0?Hx:H;const pt=90-be+(x*b>0?up*1.35:0);
  for(let i=0;i<3;i++){pose({pelvis:P,pitch:pt-2,neck:-22,head:-12,spine:4,clav:{e:2,p:12},arm:(S,s)=>({...palm(gx,.87,s,-28),pole:V(.5*s,.1,-1)}),leg:(h,s)=>{const la=be+36*x*b;
    const fr={A:V(.85*s,h.y-Math.sin(la*D)*L,h.z-Math.cos(la*D)*L),foot:rot(X,90-la+52),pole:V(.04*s,-1,0)};if(b<=0){const t=toes(V(.85*s,T0.y,T0.z),phi,s);return {...t,pole:V(.04*s,-1,0)}}
    const t=toes(V(.85*s,T0.y,T0.z),phi,s),w=ss(0,.5,b);return {A:t.A.lerp(fr.A,w),foot:t.foot.slerp(fr.foot,w),pole:fr.pole}}});P=P.clone().add(V(0,Sy-out.L.S.y,Sz-out.L.S.z))}}});
