import {start,pose,V,lerp,ss,TS,dualPress,machineLegs,VA,out,redSide} from './_wF.js';
import {freeThigh} from './_e_arms.js';
const m=dualPress({load:true});
start({secondary:TS,cam:[24,7,28],cam2:[-22,8,30],setup:{cam:[-22,8,30]},fault:{red:['lower_back','abs'],cam:[4,6,37]},rects:m.rects,update(r,M){const x=M.bad,j=1-M.set;r*=1-.27*x;
 const L=VA.sit(j,V(0,5.38,.2),-6,5),P={pelvis:L.pelvis,pitch:L.pitch,side:-13*x,spine:L.spine,neck:L.neck,thumb:{R:0},clav:{L:{e:lerp(1,17,r)+3*x},R:{e:-1}},arm:(S,s)=>{if(s<0){const o=freeThigh(S,s),l=out.legR;if(l&&x>0)o.G.addScaledVector(l.H.clone().sub(l.K),.13*x);return o}const h=m.handle(r,s);return VA.grab({G:h.G,k:h.k,pole:V(s*1,lerp(-1,-.4,r),.4)},s,j,V(1.6,6.35,2.5),V(1.2,0,.6),{pole:V(.7,-1,-.5)})},leg:machineLegs};
 if(!out.legR)pose(P);pose(P);m.set(r,0)}});
