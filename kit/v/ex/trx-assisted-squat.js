import {start,V,lerp,ss,sq,station,strapHand,trxHandles,out,upFault} from './_wC.js';
const {an,rects}=station(7.4),h=trxHandles(an),L=6.35;
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[31,5,11],cam2:[-20,6,-27],setup:{cam:[31,5,11]},fault:{red:['biceps','forearms'],cam:[34,5,5],phase:upFault(.6)},rects,update(r,m){const b=m.bad,q=1-m.set;
 sq(r,m,{x:1.8,yaw:16,kp:.36,sh:[1,24],th:[3,97],p:[0,14],slo:.8,dp:-13*b,dz:-.35*b,clav:{p:lerp(3,9,r)*(1-b)},neck:lerp(0,-5,r)+8*b,arm:(S,s)=>({G:strapHand(S,an,L,lerp(4.0,5.72,ss(0,.85,r))-2.3*b+.9*q,1.45*s),k:V(-.15*s,.9,-.45),pole:V((.35+.5*b)*s,-1,-.3-.5*b)})});['L','R'].forEach((k,i)=>h[i].set(out[k]))}});
