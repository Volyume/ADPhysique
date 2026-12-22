import {start,pose,V,calfS,step,bounceP,post} from './_wK2.js';
import {relaxed} from './_c_squat_hinge.js';
// one hand on a post for balance only
const h=1.7,m=calfS(h,{A0:-27}),R=step({y:h,z0:-.3,d:3,w:4.8}),ps=post(-3.6,1.6,14),g=ps.grip(12.3);
start({primary:'calves',secondary:[],cam:[29,5,-22],cam2:[34,4,5],setup:{cam:[34,5,5]},fault:{red:['ankles'],cam:[33,3,-10],phase:bounceP(4,.5)},rects:[...R,...ps.rects],update(r,mm){pose({...m(r,1-mm.set),neck:-1,clav:{e:-2},arm:(S,s)=>s<0?g(S,s):relaxed(S,s)})}});
