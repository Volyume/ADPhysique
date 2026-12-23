import {start,V,lerp,link,dark,out,pose,dir,fk,holdBar,cbar,pulleyAt,rot,X} from './_wM.js';
import {layY,headRest,bodyShadow} from './_f_glutes_core_neck.js';
// flat on the floor, feet towards the low pulley, cable running between the legs
const st=pulleyAt({z:11.4,y:1.35,travel:3.2,h:14}),bar=cbar(2.7),c=link(.06,dark),H=V(0,layY(-90),0),N=headRest(H,-90);
start({cam:[31,11,8],cam2:[-23,15,20],setup:{cam:[31,11,8]},fault:{red:['shoulders','elbows'],cam:[34,9,3]},rects:[...st.rects,...bodyShadow,[0,4.6,3.4,7]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:H,pitch:-90,spine:16*q,neck:N.neck+10*q,head:N.head+8*q,clav:{e:-3,p:-2+8*b},leg:(h,s)=>({A:V(1.75*s,.58,7.86),pole:V(.12*s,1,.1),foot:rot(V(0,1,0),10*s).multiply(rot(X,-80))}),
  arm:(S,s)=>fk(S,s,{u:dir(s,100+48*b,.06),fa:dir(s,lerp(106,226,r)+6*b,.0),gx:2.05})});
 holdBar(bar);bar.quaternion.identity();c.set(bar.aim(st.P),st.P);st.tw.set(r)}});
