import {start,pose,V,D,lerp,rot,barbell,out,DIM} from '../kit.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3});
start({primary:'hamstrings',secondary:['glutes','back'],first:'lower',cam:[30,5,-19],cam2:[-30,5,-19],setup:{cam:[33,5,-9]},fault:{red:['lower_back','upper_back']},update(r,m){const b=m.bad,q=1-m.set;
 const a=lerp(2,33,r)*D,sh=lerp(1,4,r)*D,K=V(0,.71+DIM.LS*Math.cos(sh),DIM.LS*Math.sin(sh)),H=V(0,K.y+DIM.LT*Math.cos(a)-.04,K.z-DIM.LT*Math.sin(a)),pt=lerp(0,68,r);
 let gz=0,gy=0;
 pose({pelvis:H,pitch:pt*(1-.36*b)-4*q,spine:52*b+24*q,neck:-pt*.12+10*b+12*q,head:-pt*.10+6*b+6*q,clav:{e:-3,p:8*b+8*q},
  arm:(S,s)=>{const L=DIM.LUP+DIM.LF+DIM.GR-.06;gz=lerp(1.30,1.0,r);for(let i=0;i<3;i++){gy=S.y-Math.sqrt(L*L-(S.z-gz)**2);const t=Math.min(1,Math.max(0,(gy-K.y)/(H.y-K.y)));gz=gy>K.y?lerp(K.z+.98,H.z+1.28,t):K.z+.92}
   return {G:V(2.35*s,gy,gz),k:V(-s,0,0),pole:V(.3*s,0,-1)}},
  leg:(h,s)=>({A:V(1.35*s,.71,0),pole:V(.12*s,0,1)})});
 bar.position.set(0,gy,gz)}});
