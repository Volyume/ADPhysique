import {redArm} from './_vf.js';redArm(1);
import {start,pose,V,D,X,Y,lerp,ss,clamp,rot,dumbbell,along,out,DIM,LEN,headTurn,thumbWrap,goR} from './_k_ballistic.js';
// dumbbell locked out over the left shoulder, feet turned to the right. hips slide back and to the left, free hand runs down the leg. mistake: a plain side bend at the waist
const db=dumbbell({r:.7,w:.8,h:1.3}),x=1.95,fy=-34;
goR({first:'lower',primary:'abs',secondary:['glutes','side_delts'],follow:0,cam:[24,6,28],cam2:[-28,7,20],setup:{cam:[24,6,28]},fault:{red:['lower_back'],cam:[12,8,-33]},update(r,m={set:1,bad:0}){const e=r,q=1-m.set,sb=m.bad;
 const H=V(lerp(0,.95,e),lerp(8.53,8.28,e)-.05*Math.sin(Math.PI*e),lerp(0,-1.5,e)),yaw=lerp(lerp(-10,-42,e),-24,sb);if(sb)H.lerp(V(.45,8.45,-.05),sb);
 pose({pelvis:H,yaw,pitch:lerp(lerp(1,86,e),4,sb),roll:lerp(lerp(0,24,ss(.1,1,e)),13,sb),side:44*sb,twist:lerp(lerp(6,46,ss(.05,1,e)),4,sb),spine:lerp(0,3,e)+8*q,neck:-6+6*q,head:lerp(-6,-4,e)+4*q,clav:{L:{e:8-8*q,p:lerp(0,-8,e)},R:{e:0,p:lerp(0,12,e)}},
  arm:(S,s)=>{if(s>0){const G=V(S.x+.05,S.y+Math.sqrt((LEN*.988)**2-.01),S.z),k=V(-.8,0,-.6),pole=V(1,0,.35);if(!q)return {G,k,pole};const w=ss(.05,.95,1-q),G0=V(S.x+.85,S.y+.55,S.z+.8);G0.lerp(G,w);G0.x+=.35*Math.sin(Math.PI*w);return {G:G0,k,pole:V(.8,-1,-.1).lerp(pole,w)}}
   const G=V(lerp(-2.9,-2.35,e),lerp(8.15,1.12,e),lerp(.75,2.75,ss(0,.8,e)));if(sb)G.lerp(V(-2.75,lerp(8.15,5.2,e),1.0),sb);const v=G.clone().sub(S),l=v.length();if(l>LEN)G.copy(S).addScaledVector(v,LEN/l);return {G,k:V(lerp(.2,.35,e),0,1),pole:V(-.6,.1,-.8),curl:lerp(.3,.12,e)}},
  leg:(h,s)=>({A:V(x*s,.71,0),foot:rot(Y,fy+(s>0?6:-4)),pole:V(Math.sin(fy*D),0,Math.cos(fy*D))})});
 thumbWrap('L');headTurn(lerp(0,84,ss(.1,.9,e))*(1-.75*sb));along(db,out.L.G,out.L.k)}});
