import {start,V,lerp,ss,pistol,station,strapHand,trxHandles,out,upFault} from './_wC.js';
const {an,rects}=station(8.6),h=trxHandles(an),L=7.3;
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[30,5,14],cam2:[23,7,-24],setup:{cam:[30,5,14]},fault:{red:['biceps','forearms'],cam:[34,5,5],phase:upFault(.6)},rects,update(r,m){const b=m.bad,q=1-m.set;
 pistol(r,m,{p:[0,16],sh:[1,28],rects,dp:-12*b,dH:V(0,0,-.4*b),clav:{p:lerp(3,9,r)*(1-b)},arm:(S,s)=>({G:strapHand(S,an,L,lerp(4.0,5.72,ss(0,.85,r))-2.3*b+.7*q,1.35*s),k:V(-.15*s,.9,-.45),pole:V((.35+.5*b)*s,-1,-.3-.5*b)})});['L','R'].forEach((k,i)=>h[i].set(out[k]))}});
