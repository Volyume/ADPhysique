import {start,pose,V,lerp,at,dirOf} from './_i_legs.js';
import {HH,hyper,legs} from './_i_hyper.js';
import {kp} from './_wA.js';
start({primary:'back',secondary:['glutes','hamstrings'],first:'lower',cam:[29,10,-18],cam2:[-29,10,-18],setup:{cam:[32,8,8]},
 fault:{red:['lower_back','neck'],cam:[33,7,-9],phase:kp([[0,0,0,1],[.20,1,0,1],[.23,1,0,1],[.35,1,1,1],[.42,1,1,.5],[.50,1,1,.5],[.62,0,0,.5],[.65,0,0,1],[.80,1,0,1],[.83,1,0,1],[.985,0,0,1],[1,0,0,1]])},rects:hyper(),update(r,m){const b=m.bad,q=1-m.set,rr=m.f?r*Math.min(1,Math.max(0,2*m.f-1)):r,p=lerp(lerp(45,119,rr)+34*q,33,b);// the thrown rep goes straight from the bottom to past level

 pose({pelvis:HH,pitch:p,spine:12*q-34*b,neck:-5+8*q-10*b,head:-4+4*q-8*b,clav:{p:12},arm:(S,s)=>{const f=V(-.72*s,.62,-.12).normalize(),pm=V(0,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);
   return {G:at(V(-1.15*s,5.45,s>0?1.72:1.22)),f:dirOf(f),k:dirOf(k),pole:dirOf(V(.55*s,-1,.45)),curl:.2}},leg:legs})}});
