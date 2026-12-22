import {start,pose,V,calfS,step,bounceP,out} from './_wK2.js';
import {dumbbell,along} from '../kit.js';
// tall block, heels well below its top at the bottom
const h=2.5,m=calfS(h,{A0:-33}),R=step({y:h,z0:-.3,d:3,w:4.8}),db=[dumbbell(),dumbbell()];
start({primary:'calves',secondary:[],cam:[26,5,-26],cam2:[33,4,7],setup:{cam:[33,6,8]},fault:{red:['ankles'],cam:[33,3,-10],phase:bounceP(4,.4)},rects:R,update(r,mm){pose({...m(r,1-mm.set),clav:{e:-3},arm:(S,s)=>({G:V(S.x+.55*s,S.y-6.02,S.z+.12),k:V(0,0,1),pole:V(.35*s,0,-1)})});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
