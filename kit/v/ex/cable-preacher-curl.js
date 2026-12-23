import {start,V,lerp,link,dark,out,pose,dir,fk,holdBar,cbar,preacher,PRE,preLeg,vOff,pulleyAt} from './_wM.js';
const pb=preacher(),st=pulleyAt({z:7.7,y:1.35,travel:3.4}),bar=cbar(2.7),c=link(.06,dark);
start({cam:[28,12,17],cam2:[-25,13,17],setup:{cam:[28,12,17]},fault:{red:['elbows','shoulders'],cam:[33,9,9]},rects:[...pb.rects,...st.rects],update(r,m){const b=m.bad,q=1-m.set,
 go=(b,q)=>pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,clav:PRE.clav,...vOff(Math.max(b,q),b),leg:preLeg,arm:(S,s)=>fk(S,s,{u:dir(s,PRE.A+34*b+24*q,0),fa:dir(s,PRE.A+lerp(9,121,r)+14*b+24*q,0),gx:2.0})});
 go(0,0);pb.fit(out.L);if(b||q)go(b,q);holdBar(bar);bar.quaternion.identity();c.set(bar.aim(st.P),st.P);st.tw.set(r)}});
