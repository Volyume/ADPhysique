import {start,pose,V,lerp,at,dirOf} from './_i_legs.js';
import {HH,hyper,legs} from './_i_hyper.js';
start({primary:'glutes',secondary:['hamstrings','back'],cam:[29,9,-19],rects:hyper(),update(r){const p=lerp(128,45,r);
 pose({pelvis:HH,pitch:p,neck:lerp(-6,-4,r),head:-4,clav:{p:12},arm:(S,s)=>{const f=V(-.72*s,.62,-.12).normalize(),pm=V(0,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);
   return {G:at(V(-1.15*s,5.45,s>0?1.72:1.22)),f:dirOf(f),k:dirOf(k),pole:dirOf(V(.55*s,-1,.45)),curl:.2}},leg:legs})}});
