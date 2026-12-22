import {start,pose,V,D,lerp,ss,palm,toes,DIM,out} from './_wB.js';
const Z=5.75,X=2.6,T=-5.0,L=DIM.LT+DIM.LS-.06;
// keys: r, leg angle at the ankle from vertical, shoulder height, spine bend, neck, head, heel lift
const K=[[0,28.5,null,0,4,2,38],[.3,40,3.2,0,-4,-6,46],[.52,60,1.95,-6,-20,-14,62],[.74,78,2.75,-34,-24,-16,78],[1,87,5.6,-62,-14,-12,84]];
const at=(i,r)=>{let k=0;while(k<K.length-2&&r>K[k+1][0])k++;const g=n=>K[Math.max(0,Math.min(K.length-1,n))][i],a=g(k-1),b=g(k),c=g(k+1),d=g(k+2),u=Math.min(1,Math.max(0,(r-K[k][0])/(K[k+1][0]-K[k][0])));return .5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u)};
let S0=null;
start({primary:'chest',secondary:['front_delts','triceps'],first:'lift',cam:[35,5,13],cam2:[-24,10,25],setup:{cam:[-24,10,25]},fault:{red:['hips','lower_back'],cam:[36,5,10]},samples:[0,.3,.52,.74,1],follow:0,rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[1.1,T-.3,.9,1.2],[-1.1,T-.3,.9,1.2]],update(r,M){const x=M.bad,j=1-M.set;
 const phi=at(6,r),a=toes(V(0,.1,T),phi,1).A,sp=at(3,r)*(1-.85*x),leg=(H,s)=>{const q=toes(V(1.15*s,.1,T),phi,s);return {...q,pole:V(.05*s,-.5,1)}},
  arm=(S,s)=>({...palm(X,Z,s,8),pole:V(s*.75,.35,-1)}),go=(P,pt)=>pose({pelvis:P,pitch:pt,spine:sp,neck:at(4,r)*(1-x),head:at(5,r)*(1-.6*x),clav:{e:lerp(14,-4,ss(0,.7,r)),p:0},arm,leg});
 const hip=t=>V(0,Math.max(1.5,a.y+L*Math.cos(t)),a.z+L*Math.sin(t));
 if(S0===null){S0=0;const t=28.5*D;go(hip(t),134);S0=out.L.S.y;K[0][2]=S0}
 let t=(at(1,r)+3*x)*D,P=hip(t),sh=lerp(at(2,r),2.3,x),pt=lerp(134,lerp(100,62,ss(.5,1,r)),ss(0,.5,r));
 if(j>0)P.lerp(V(0,3.95,-.1),j);
 for(let i=0;i<14;i++){go(P,pt);const e=out.L.S.y-(j>0?lerp(sh,5.0,j):sh);pt+=Math.max(-12,Math.min(12,e/5.0/D*.8))}
}});
