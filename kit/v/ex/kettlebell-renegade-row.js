import {V,lerp,plank,out,start} from './_a_press.js';
import {trunk,front} from './_b_pull.js';
import {kbell,hang,rep,bellShadow} from './_l_kb.js';
const kb=[kbell({r:.9}),kbell({r:.9})],B=kb[0].base,SH=B+5.82,toe=V(0,.12,-7.4),X=2.35;let Z=null;
const body=(l,q)=>{plank({toe,sh:SH,phi:62,sx:2.3,neck:-12,head:-8,clav:{L:{p:lerp(5,-10,l)},R:{p:lerp(5,-10,q)}},arm:(S,s)=>{const u=s>0?l:q,z=Z??S.z,a=52;
 const E=S.clone().addScaledVector(trunk(a),-3.3).addScaledVector(front(a),.75);return {G:V(s*lerp(X,2.95,u),lerp(B,E.y,u),lerp(z,E.z,u)),k:V(-.1*s*u,0,1),pole:V(.28*s,lerp(.1,.8,u),-1)}}})};
const sh=kb.map(bellShadow);body(0,0);Z=out.L.S.z;
start({primary:'back',secondary:['abs','front_delts'],cam:[25,13,-17],samples:[0,.5,1,-.5,-1],views:[0,1,-1],rects:[[2.3,-7,.9,1],[-2.3,-7,.9,1]],
 phase:t=>t>=4.7?0:rep(t,.1,.85,.25,1.1)-rep(t,2.4,.85,.25,1.1),update(r){body(Math.max(0,r),Math.max(0,-r));hang(kb[0],'L');hang(kb[1],'R');sh.forEach(f=>f())}});
