import {dip,V,lerp,ringRig,ringHand,kp} from './_wL.js';
import {holdP} from './_wJ.js';
const g=ringRig();
// presses up into the support, holds it still with the rings turned out, eases back. mistake: the body hangs between shrugged shoulders
dip({Y:10.4,p:[3,13],secondary:['chest','abs'],reps:1.4,phase:holdP,map:r=>.62*(1-r),cam:[14,5,33],cam2:[-29,6,16],setup:{cam:[-29,6,16]},fault:{red:['traps','shoulders'],cam:[9,6,34],phase:kp([[0,0,0],[.2,1,0],[.27,1,0],[.40,1,1],[.58,1,1],[.72,1,0],[.80,1,0],[.985,0,0],[1,0,0]])},rects:g.rects,
 body:(P,{x})=>{P.pelvis.y-=1.05*x;P.clav.e+=24*x;P.neck+=5*x},
 leg:(H,s,{r,w})=>{const a=lerp(0,1,Math.min(1,r/.62)),L=V(.75*s,H.y-lerp(7.9,6.6,a*(1-w)),H.z+lerp(.7,-2.0,a*(1-w)));if(w>0)L.lerp(V(1.05*s,Math.max(.71,H.y-7.9),H.z+.1),w);if(L.y<.71)L.y=.71;return {A:L,pole:V(.05*s,.0,1),foot:rotX(lerp(30,34,a)*(1-w))}},
 arm:(S,s,{r})=>({G:V(s*2.45,10.4,.2),...ringHand(s,lerp(112,80,Math.min(1,r/.62))),pole:V(s*.3,.1,-1),curl:1})},()=>g.put(1));
import {rot} from './_wL.js';function rotX(a){return rot(V(1,0,0),a)}
