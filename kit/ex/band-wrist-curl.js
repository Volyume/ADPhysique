import {start,V,link,out} from '../kit.js';
import {sit2,fore,wbench,freeThigh,dhandle,band} from './_e_arms.js';
const bn=wbench(),m=band(),h=dhandle(m),b=link(.1,m),F=V(2.45,.1,4.6);link(.1,m).set(F,V(.9,.1,4.6));link(.1,m).set(V(.9,.1,4.6),V(.5,.1,5.6));
start({primary:'forearms',secondary:[],cam:[25,11,18],rects:bn.rects,update(r){sit2({thumb:{R:0},arm:(S,s)=>s>0?fore(S,s,r):freeThigh(S,s)});b.set(h.set(out.L.G,out.L.k,F),F)}});
