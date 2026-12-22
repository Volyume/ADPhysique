import {start,V,link,out} from '../kit.js';
import {sit2,fore,wbench,freeThigh,dhandle,band,vSit,redSide} from './_e_arms.js';
const bn=wbench(),m0=band(),h=dhandle(m0),b=link(.1,m0),F=V(2.45,.1,4.6);link(.1,m0).set(F,V(.9,.1,4.6));link(.1,m0).set(V(.9,.1,4.6),V(.5,.1,5.6));redSide(1);
start({primary:'forearms',secondary:[],cam:[25,11,18],cam2:[34,9,-6],setup:{cam:[25,11,18]},fault:{red:['elbows','biceps'],cam:[32,9,8]},rects:bn.rects,update(r,m){const e=m.bad,q=1-m.set;sit2({...vSit(q),thumb:{R:0},arm:(S,s)=>s>0?fore(S,s,r,{dy:1.4*q,tilt:20*e,hi:48-34*e}):freeThigh(S,s)});b.set(h.set(out.L.G,out.L.k,F),F)}});
