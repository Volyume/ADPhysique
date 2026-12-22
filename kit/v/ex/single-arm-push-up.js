import {start,V,lerp,pu,palm,chestF,redArm} from './_wH.js';
redArm(1);const X=1.35,Z=4.75,FX=2.1;
// free hand rests on the lower back, feet wide
const back=(S,s)=>{const c=chestF();return {G:c.p(-.1,3.25,-.92),f:c.d(.95,.16,.02).normalize(),k:c.d(-.1,1,0),pole:c.d(-1,-.35,.15),curl:.02,gp:.1}};
start({primary:'chest',secondary:['triceps'],first:'lower',cam:[25,9,25],cam2:[32,8,-3],setup:{cam:[25,9,25]},fault:{red:['hips','lower_back'],cam:[27,14,-8]},follow:0,rects:[[X,Z,1.1,2],[FX,-7.8,.9,1],[-FX,-7.8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set;
 pu({toe:V(0,.12,-8.0),sx:FX,kneel:j,sh:lerp(5.0,2.05,r)+.35*x,phi:lerp(66,80,r),sway:-.35,roll:-5*r-30*x,twk:.35,lift:-.25*x,clav:{L:{p:lerp(5,-7,r)},R:{p:-6}},arm:(S,s)=>s>0?{...palm(X,Z,s,6),pole:V(.55,.3,-1)}:back(S,s)})}});
