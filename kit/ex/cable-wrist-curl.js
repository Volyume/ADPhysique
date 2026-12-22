import {start,V,tower,pulley,link,box,add,steel,dark,out} from '../kit.js';
import {sit2,fore,wbench,freeThigh,dhandle} from './_e_arms.js';
const bn=wbench(),PX=1.9,tw=tower({x:PX,z:10.6,h:14,travel:.9}),P=V(PX,1.3,8.9);pulley(P);add(box(.6,.4,1.8),steel,V(PX,.7,9.7));const h=dhandle(),c=link(.06,dark);
start({primary:'forearms',secondary:[],cam:[30,13,7],rects:[...bn.rects,...tw.rects],update(r){sit2({thumb:{R:0},arm:(S,s)=>s>0?fore(S,s,r):freeThigh(S,s)});c.set(h.set(out.L.G,out.L.k,P),P);tw.set(r)}});
