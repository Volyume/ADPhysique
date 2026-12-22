import {start,pose,V,D,lerp,rot,hinge,landmine,stand,out,hipIK,rest,trunk,front} from './_wG.js';
import {redArm} from './_vf.js';redArm(1);
// the bar lies between the feet, one hand grips under it just behind the collar, the other arm rests on the thigh
const ZP=-9.1,L=12.8,lm=landmine(ZP,L,{over:4.95,pr:1.15,back:3.55});
const need=()=>Math.max(...['L','R'].slice(0,1).map(k=>out[k].S.distanceTo(out[k].G)-5.95));
start({primary:'back',secondary:['biceps'],cam:[24,16,-25],cam2:[27,9,19],setup:{cam:[33,8,-8]},fault:{red:['lower_back','shoulders'],cam:[13,19,-30]},rects:[[0,ZP,2.8,2.2]],update(r,m){const b=m.bad,q=1-m.set;let a=lerp(20.3,33,r)+2.5*b+12.7*q;const bar=lm.bar,h=hinge(36,9,57,0,q,{t:[18,5,30]});
 const go=()=>{bar.quaternion.copy(rot(V(1,0,0),-a));bar.updateMatrixWorld();const k=V(0,0,1).applyQuaternion(bar.quaternion);
 pose({pelvis:h.H,pitch:h.p,twist:42*b,neck:-10*(1-.7*q),head:-8*(1-.7*q),clav:{L:{e:0,p:lerp(9,-13,r)},R:{e:1,p:3}},
  arm:(S,s)=>{if(s>0)return {G:V(0,0,L).applyMatrix4(bar.matrixWorld),k,pole:V(lerp(.7,.55,r),lerp(.1,.6,r),-1)};
   const hj=h.H.clone().add(V(-.99,0,0)),K=hipIK(hj,V(-1.75,.71,0),V(-.12,0,1)),th=K.clone().sub(hj).normalize(),up=V(0,th.z,-th.y).normalize();return rest(K.clone().lerp(hj,.42+.32*q).addScaledVector(up,.95),-1,V(.1,th.y,th.z).normalize(),V(-1,.15,-.5))},leg:stand(1.75,8)})};go();if(b||q)for(let i=0;i<8&&need()>.0;i++){a+=need()/(14*D);go()}}});
