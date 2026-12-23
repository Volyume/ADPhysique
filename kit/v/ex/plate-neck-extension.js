import {lerp,V,rot} from './_wM.js';
import {highbench,proneLegs} from './_b_pull.js';
import {plateDisc,swingP} from './_f_glutes_core_neck.js';
import {start,poseN,headN,flat} from './_wMneck.js';
const T=6.2,hb=highbench({top:T,z0:-7.0,z1:5.2,w:2.7}),pl=plateDisc(1.75,.3);
start({secondary:['traps'],cam:[24,19,17],cam2:[-22,21,18],setup:{cam:[24,19,17]},fault:{red:['neck'],phase:swingP(3),cam:[29,15,9]},rects:hb.rects,update(r,m){const b=m.bad,q=1-m.set,N={nod:lerp(26,-50,r)-10*b*r+16*q};let c,d;
 const P={pelvis:V(0,T+.98,0),pitch:91,spine:0-6*b*r,clav:{e:4,p:2},leg:proneLegs(T+.45),arm:(S,s)=>{const h=headN(N);d=h.d(0,.18,-1).normalize();c=h.p(0,8.62,-.44).addScaledVector(d,.16+1.1*q);const f=h.d(-.35*s,.9,0).normalize();
   return flat(c.clone().add(h.d(1.6*s,-.05,0)).addScaledVector(d,.05-.0*q),f,h.d(-1*s,0,.25),s,V(1*s,.15,-.35),.62)}};
 poseN(P,N);poseN(P,N);pl.position.copy(c);pl.quaternion.setFromUnitVectors(V(0,0,1),d)}});
