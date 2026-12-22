import {start,V,D,lerp,ss,DIM,rot,tower,pulley,link,box,add,steel,dark} from '../kit.js';
import {pose} from './_e_arms.js';
import {ropeUp} from './_j_arms_core.js';
const tw=tower({z:-8.6,h:16.5,travel:3.4}),P=V(0,1.3,-6.7);pulley(P);add(box(.6,.4,1.9),steel,V(0,.7,-7.4));const rp=ropeUp(2.4),c=link(.06,dark);
start({primary:'glutes',secondary:['hamstrings'],cam:[31,5,-13],cam2:[31,6,18],setup:{cam:[31,5,-13]},fault:{red:['quads','knees'],cam:[32,5,9],phase:u=>u<.16?[0,ss(0,.16,u)]:u<.24?[0,1]:u<.44?[ss(.24,.44,u),1]:u<.52?[1,1-ss(.44,.52,u)]:u<.58?[1,0]:[u>.985?0:1-ss(.58,.90,u),0]},rects:tw.rects,update(r0,m){const r=Math.min(1,r0+1-m.set),q=1-r,sq=m.bad*q;
 const a=lerp(1,34,q)*D,b=lerp(1,6,q)*D,K=V(0,.71+DIM.LS*Math.cos(b),DIM.LS*Math.sin(b)),H=V(0,K.y+DIM.LT*Math.cos(a)-.12-1.9*sq,K.z-DIM.LT*Math.sin(a)-.1*sq),p=lerp(-1,64,q)-30*sq,L=DIM.LUP+DIM.LF+DIM.GR-.1,ph=(lerp(12,-37,q)+12*sq)*D;
 pose({pelvis:H,pitch:p,neck:-p*.12,head:-p*.1,clav:{e:-3,p:6},
  arm:(S,s)=>{const x=.5,l=Math.sqrt(L*L-(S.x*s-x)**2);return {G:V(x*s,S.y-l*Math.cos(ph),S.z+l*Math.sin(ph)),k:V(0,Math.sin(ph),Math.cos(ph)),pole:V(.7*s,0,-1)}},
  leg:(h,s)=>({A:V(2.0*s,.71,0),pole:V(.2*s,0,1),foot:rot(V(0,1,0),12*s)})});
 c.set(rp.set(P),P);tw.set(r)}});
