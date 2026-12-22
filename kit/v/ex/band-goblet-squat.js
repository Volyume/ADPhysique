import {start,V,lerp,ss,sq,at,dirOf,out,bandPair,underFeet,mid} from './_wC.js';
const bd=bandPair();underFeet(2.35,.75);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[24,5,28],cam2:[-27,6,24],setup:{cam:[24,5,28]},fault:{red:['upper_back','shoulders'],cam:[33,6,10]},update(r,m){const b=m.bad,q=1-m.set;
 sq(r,{...m,set:1},{x:1.95,yaw:19,kp:.5,sh:[1,36],th:[4,98],p:[2,17],spine:30*b+16*q,dp:8*b,nk:-8*b+9*q,clav:{p:10+14*b},arm:(S,s)=>({G:at(V(.36*s,lerp(5.0,3.6,q)-.35*b,2.05+.75*b-.1*q)),f:dirOf(V(-.35*s,.62,.7)),k:dirOf(V(.12*s,.72,-.62)),pole:V(.12*s,-1,-.1)})});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'];bd[i].set(V(2.42*s,.08,.85),o.G.clone().addScaledVector(o.k,.45))})}});
