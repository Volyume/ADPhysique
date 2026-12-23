import {redArm} from './_vf.js';redArm(1);
import {kbell,press,onArm} from './_l_kb.js';
import {start,V,lerp,sq,reach} from './_wI.js';
const kb=kbell();
start({primary:'quads',secondary:['glutes','front_delts'],first:'lower',cam:[27,5,24],cam2:[-27,5,21],setup:{cam:[27,5,24]},fault:{red:['shoulders','upper_back'],cam:[34,5,3]},update(r,m){const b=m.bad,q=1-m.set;
 sq(r,m,{x:2.0,yaw:21,kp:.46,sh:[1,33],th:[3,95],p:[0,17],slo:.7,dp:17*b,spine:14*b,nk:-8*b,clav:{L:{e:13*(1-q),p:-2},R:{e:0,p:5*r}},arm:(S,s)=>{if(s<0)return reach(S,s,lerp(9,72,r),{x:.14,e:5.8});const P=press(S,s,1-q,{z:-.05});if(b>0){const d=P.G.clone().sub(S),l=d.length();P.G=S.clone().addScaledVector(d.normalize().lerp(V(.05,.72,.70),b).normalize(),l)}return P}});onArm(kb,'L')}});
