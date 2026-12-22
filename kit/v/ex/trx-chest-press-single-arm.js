import {start,V,lerp,pu,trxFrame,handles,chestF,thumb,redArm} from './_wH.js';
redArm(1);const f=trxFrame({x:4.2}),h=handles(()=>f.T(1),['L']),TZ=-7.6,FX=1.75;
const hip=(S,s)=>{const c=chestF(),ff=c.d(-s*.25,-.45,.85).normalize(),pm=c.d(-s,0,-.25);pm.addScaledVector(ff,-pm.dot(ff)).normalize();return {G:c.p(1.75*s,1.85,.72),f:ff,k:thumb(ff,pm,s),pole:c.d(s,.1,-.75),curl:.35}};
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[27,6,25],cam2:[-28,8,19],setup:{cam:[27,6,25]},fault:{red:['abs','lower_back'],cam:[24,12,24]},follow:0,rects:[...f.rects,[FX,TZ+.3,.9,1.2],[-FX,TZ+.3,.9,1.2]],update(r,M){const x=M.bad,j=1-M.set;
 pu({flat:false,thumb:{L:1,R:0},toe:V(0,.12,TZ),sx:FX,phi:lerp(52,65,r),kneel:.5*j,sh:lerp(9.75,5.95,r)+.1*x,roll:-28*x-2*r,twk:.1,lift:-.3*x,neck:-12,head:-6,clav:{L:{p:lerp(4,-6,r)},R:{}},arm:(S,s)=>s>0?{G:V(lerp(2.35,3.05,r),4.1+.05*r,3.15),k:V(-1,0,.15),pole:V(lerp(.5,.28,r),.25,-1)}:hip(S,s)});h()}});
