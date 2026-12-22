import {bounceFault,start,pose,V,smith,rackArm,barOnBack,at,backBar,D} from './_i_legs.js';
import {calfStand,step} from './_d_leg_machines.js';
const yP=1.4,hzp=-.35,p=5,BZ=hzp+(backBar.y-.46)*Math.sin(p*D)+(backBar.z-.26)*Math.cos(p*D),{bar,rects}=smith(BZ,1),m=calfStand(yP,1.05,hzp,p),R=step({y:yP,z0:-.3,d:1.6,w:5});
start({primary:'calves',secondary:[],cam:[22,5,-29],cam2:[-22,5,-29],setup:{cam:[31,5,-14]},fault:{red:['ankles'],cam:[32,3,-12],phase:bounceFault},rects:[...rects,...R],update(r,M){const q=1-M.set,P=m(q>0?.34*q:r);P.pelvis.y-=.4*q;pose({...P,neck:-2,clav:{e:4,p:-10},arm:rackArm(3.8)});barOnBack(bar)}});
