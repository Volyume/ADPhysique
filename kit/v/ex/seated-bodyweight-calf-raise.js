import {start,pose,V,lerp,step,bounceP,calfSeat,LS} from './_wK2.js';
import {bench} from '../kit.js';
const top=4.8,m=calfSeat({top,yP:1.4,Pz:4.3}),bn=bench({y:top,z0:1.3,z1:-4.6}),R=step({y:1.4,z0:4.0,d:2.6,w:5.2});
start({primary:'calves',secondary:[],cam:[30,5,-15],cam2:[29,9,20],setup:{cam:[29,9,20]},fault:{red:['ankles'],cam:[34,4,1],phase:bounceP(4,.5)},rects:[...bn.rects,...R],update(r,mm){const q=1-mm.set,k=m.kneeAt(r,q);
 pose({pelvis:m.H,pitch:4-3*q,spine:10*q,neck:4+8*q,head:6+6*q,clav:{e:-1,p:3},arm:(S,s)=>({G:V(1.35*s,m.H.y+(k.y-m.H.y)*.62+.92,k.z*.62),f:V(-.12*s,-.25+.25*(k.y-m.H.y),1),k:V(-s,0,.1),pole:V(s,-.5,-.6),curl:.22}),leg:m.leg(r,q)})}});
