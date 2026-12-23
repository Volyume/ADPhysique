import {lerp,ss,out,V} from './_wM.js';
import {plateDisc} from './_f_glutes_core_neck.js';
import {start,poseN,headN,flat,sideBench,sideLegs,sideArms,SIDE,X,Z} from './_wMneck.js';
const rects=sideBench(),pl=plateDisc(1.0,.24);
start({cam:[-7,7,33],cam2:[-27,13,14],setup:{cam:[-7,7,33]},fault:{red:['upper_back','lower_back'],cam:[-9,12,-31]},rects,update(r,m){const b=m.bad,q=1-m.set,N={tilt:lerp(-22,20,r)-6*b*r+0*q,nod:2};let c,ax;
 // heave: the whole trunk side-bends up off the pad
 const P={...SIDE,roll:SIDE.roll-3*b*r,side:-24*b*r,twist:-10*b*r,spine:6,clav:{L:{e:2+16*b*r,p:0},R:{e:2,p:26}},leg:sideLegs,arm:(S,s)=>{if(s<0)return sideArms()(S,s);const h=headN(N),d=h.d(1,.12,0).normalize();c=h.p(.80+.14,8.72,.42).addScaledVector(d,.02);ax=d;
   const f=h.d(-.10,1,.0).normalize();if(q){c.add(V(2.2*q,1.0*Math.sin(Math.PI*q)+.0*q,1.2*q));}return flat(c.clone().addScaledVector(d,.40).addScaledVector(f,-.15),f,d.clone().negate(),s,V(.4,1,.5),.12,{gp:.06})}};
 poseN(P,N);poseN(P,N);pl.position.copy(c);pl.quaternion.setFromUnitVectors(V(0,0,1),ax)}});
