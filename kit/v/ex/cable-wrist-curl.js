import {start,V,tower,pulley,link,box,add,steel,dark,out} from '../kit.js';
import {sit2,fore,wbench,freeThigh,dhandle,vSit,redSide} from './_e_arms.js';
const bn=wbench(),PX=1.9,tw=tower({x:PX,z:10.6,h:14,travel:.9}),P=V(PX,1.3,8.9);pulley(P);add(box(.6,.4,1.8),steel,V(PX,.7,9.7));const h=dhandle(),c=link(.06,dark);redSide(1);
start({primary:'forearms',secondary:[],cam:[30,13,7],cam2:[25,13,-18],setup:{cam:[30,13,7]},fault:{red:['elbows','shoulders']},rects:[...bn.rects,...tw.rects],update(r,m){const e=m.bad,q=1-m.set;sit2({...vSit(q,e),thumb:{R:0},arm:(S,s)=>s>0?fore(S,s,r,{dy:1.4*q+1.8*e,tilt:-26*e}):freeThigh(S,s)});c.set(h.set(out.L.G,out.L.k,P),P);tw.set(r)}});
