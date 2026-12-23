import {medBall,ballArm} from './_wJ.js';
import {start,V,lerp,sq,at,rot,X,liveFeet} from './_wI.js';
const ball=medBall(1.3),R=ball.R;
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,5,23],cam2:[-28,6,18],setup:{cam:[27,5,23]},fault:{red:['lower_back','upper_back'],cam:[33,6,5]},update(r,m){const b=m.bad,q=1-m.set,w=Math.max(b,.5*q);let C=null;
 sq(r,m,{x:1.95,yaw:19,kp:.46,sh:[1,34],th:[3,97],p:[1,15],slo:.8,dp:18*b,dth:-13*b,spine:22*b,nk:-6*b,clav:{e:1,p:9+3*b},arm:(S,s)=>{C??=at(V(0,4.85-1.1*w,2.5+1.35*w));return ballArm(C,R,{back:.25,pole:[.55,-1,-.15]})(S,s)}});ball.position.copy(C);ball.shade();liveFeet()}});
