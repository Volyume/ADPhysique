import {start,V,D,DIM,rot,X,Z,quad,quadRects,kneel,legMix,win,lerp,loopBand,thighBand,kneeShade} from './_wE.js';
const bd=loopBand(.6);
const sh=kneeShade();
start({primary:'glutes',secondary:['adductors'],cam:[26,13,-16],cam2:[29,10,18],setup:{cam:[29,10,18]},fault:{red:['lower_back','hips'],cam:[24,17,-15]},rects:quadRects,update(r,m){const b=m.bad,q=1-m.set;
 quad({q,open:30*b,x:-.22*r-.25*b,dy:0,leg:(h,s)=>{if(s<0)return kneel(s);const a=(lerp(0,58,r)+12*b)*D,l=3.40,A=h.clone().add(V(Math.sin(a)*l,-Math.cos(a)*l,-DIM.LS+.03+.1*r));const o={A,pole:V(Math.sin(a),-Math.cos(a),.35),foot:rot(Z,a/D).multiply(rot(X,168))};return legMix(win(q,.6,1),s,kneel(s),o,0)}});thighBand(bd,.72,.70);sh()}});
