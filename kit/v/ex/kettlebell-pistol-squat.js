import {kbell} from './_l_kb.js';
import {redSide,start,V,lerp,at,dirOf,pistol,upFault} from './_wC.js';
const kb=kbell({r:.92,hw:.62}),C=V(0,6,2.2);redSide(1);
start({primary:'quads',secondary:['glutes','hamstrings','calves'],first:'lower',cam:[28,5,21],cam2:[-14,7,33],setup:{cam:[28,5,21]},fault:{red:['knees'],cam:[6,6,34],phase:upFault(.8)},update(r,m){const b=m.bad,q=1-m.set;C.set(0,5.95-1.2*q-.1*r,2.2+1.15*r);
 pistol(r,m,{p:[2,27],cave:.75*b,clav:{p:10+4*r},arm:(S,s)=>({G:at(V(.70*s,C.y-.48,C.z)),f:dirOf(V(-.2*s,.66,.7)),k:dirOf(V(.1*s,.68,-.66)),pole:V(lerp(-.1,.25,r)*s,-1,-.1),curl:.8})});kb.place(at(C),dirOf(V(1,0,0)),dirOf(V(0,-1,0)))}});
