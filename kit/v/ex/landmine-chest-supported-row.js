import {start,pose,V,D,lerp,rot,out,landmine} from './_wG.js';
import {incline,toes} from './_b_pull.js';
import {early} from './_b_pull.js';
// the bar comes in from behind the feet, between the two posts of the bench
const I=incline({a:38,y:7.0,twin:.95,lo:1.0,hi:4.5,post:1.2,w:2.1,base:[-3.4,4.6]}),ZP=-9.4,G0=V(0,4.8,4.2),L=Math.hypot(G0.y-.75,G0.z-ZP),lm=landmine(ZP,L,{over:4.9,pr:1.15,back:3.6,pl:2});
const need=()=>Math.max(...['L','R'].slice(0,2).map(k=>out[k].S.distanceTo(out[k].G)-5.95));
start({primary:'back',secondary:['rear_delts','biceps'],cam:[-25,13,-23],cam2:[27,8,-22],setup:{cam:[-33,7,4]},fault:{red:['lower_back','hips'],cam:[-34,7,-5],phase:early},rects:[...I.rects,[0,ZP,2.8,2.2]],update(r,m){const b=m.bad,q=1-m.set;let a=lerp(16.6,26.5,r)+3*b;const bar=lm.bar;let k;
 const go=()=>{bar.quaternion.copy(rot(V(1,0,0),-a));bar.updateMatrixWorld();k=V(0,0,1).applyQuaternion(bar.quaternion);
 pose({pelvis:I.H,pitch:I.p-9*q-16*b,spine:-12*b,neck:-6+4*q-6*b,head:-4,clav:{e:lerp(1,-2,r),p:lerp(9,-13,r)},
  arm:(S,s)=>({G:V(0,0,L+(s>0?.5:-.5)).applyMatrix4(bar.matrixWorld),k,pole:V(lerp(.7,1.0,r)*s,lerp(.1,.6,r),-.9)}),leg:toes(1.5,-5.3)})};go();for(let i=0;i<8&&need()>.0;i++){a+=need()/(14*D);go()}}});
