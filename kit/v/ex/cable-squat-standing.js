import {start,V,lerp,sqL,at,dirOf,out,link,upFault,add,rod,THREE,steel,dark,chrome,liveFeet} from './_wI.js';
import {frontTower} from './_wG.js';
// rope from a low pulley in front, both ends held in at the chest
const T=frontTower({PY:1.5,ZT:12.6,h:15.5,travel:3.2}),P=T.P,cb=link(.06,dark),rp=[link(.13,dark),link(.13,dark)],kn=[1,-1].map(()=>add(new THREE.SphereGeometry(.27,20,14),dark)),rg=add(new THREE.TorusGeometry(.17,.05,12,28),chrome),S2=[link(.13,dark),link(.13,dark)];let D0=0;
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[30,6,12],cam2:[22,7,-25],setup:{cam:[30,6,12]},fault:{red:['knees'],cam:[21,6,22],phase:upFault()},rects:T.rects,update(r,m){const b=m.bad;
 sqL(r,m,{x:1.85,yaw:16,kp:.38,cave:.62*b,sh:[2,29],th:[5,96],p:[-2,14],dz:-.25,slo:.6,clav:{p:8},arm:(S,s)=>({G:at(V(.46*s,5.05,2.15)),f:dirOf(V(-.12*s,.80,.58)),k:dirOf(V(.12*s,.58,-.80)),pole:V(.35*s,-1,-.1)})});
 const c=out.L.G.clone().lerp(out.R.G,.5),j=c.clone().addScaledVector(P.clone().sub(c).normalize(),2.0);['L','R'].forEach((k,i)=>{const o=out[k],e=o.G.clone().addScaledVector(o.k,.55);rp[i].set(e,o.G.clone().addScaledVector(o.k,-.5));kn[i].position.copy(e)});
 S2.forEach((l,i)=>l.set(out[i?'R':'L'].G.clone().addScaledVector(out[i?'R':'L'].k,-.5),j));rg.position.copy(j);cb.set(j,P);const d=j.distanceTo(P);if(!D0)D0=d;T.tw.set(Math.max(0,.75+(d-D0)/3.2));liveFeet(T.rects)}});
