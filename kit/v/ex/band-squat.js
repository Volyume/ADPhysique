import {start,V,lerp,sq,at,dirOf,out,bandPair,underFeet,link,dark,upFault} from './_wC.js';
const bd=bandPair(),hd=[link(.17,dark),link(.17,dark)];underFeet(2.12,.35);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[26,5,26],cam2:[-30,6,13],setup:{cam:[26,5,26]},fault:{red:['knees'],cam:[6,5,34],phase:upFault()},update(r,m){const b=m.bad,q=1-m.set;
 sq(r,{...m,set:1},{x:1.6,yaw:13,kp:.24,cave:.55*b,sh:[1,33],th:[4,95],p:[1,17],spine:14*q,nk:8*q,clav:{e:0,p:4},arm:(S,s)=>({G:at(V(3.0*s,6.25-1.5*q,1.1+.7*q)),k:dirOf(V(-1*s,.05,-.15)),pole:dirOf(V(.5*s,-1,.05))})});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],e=o.G.clone().addScaledVector(o.k,-.62);hd[i].set(e,o.G.clone().addScaledVector(o.k,.58));bd[i].set(V(2.15*s,.08,.35),e)})}});
