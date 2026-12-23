import {start,V,lerp,link,dark,out,pose,dir,fk,hang,dhandle,redSide,pulleyAt} from './_wM.js';
import {onBench,legsBench} from './_a_press.js';
// the pulley is behind the bench so that the cable keeps the hanging arm under stretch
const b=onBench(52),X=3.0,st=pulleyAt({x:X,y:1.3,z:-7.6,travel:3.2,w:3.4}),h=dhandle(),c=link(.06,dark);redSide(1);
start({cam:[27,8,18],cam2:[30,9,-11],setup:{cam:[27,8,18]},fault:{red:['shoulders','front_delts'],cam:[33,6,6]},rects:[...b.rects,...st.rects],update(r,m){const e=m.bad,q=1-m.set;
 pose({pelvis:b.P,pitch:b.pt+30*q,spine:10*q,neck:2+6*q,head:6,thumb:{R:.4},clav:{L:{e:-3,p:-8+8*q+10*e},R:{e:-2,p:0}},leg:legsBench(3.3),arm:(S,s)=>s<0?{G:V(-1.95,6.1,.7),f:V(.25,-.3,1),k:V(1,.0,-.2),pole:V(-1,-.4,-.6),curl:.25}:fk(S,s,{u:dir(s,-2+52*e,.16),fa:dir(s,lerp(5,131,r)+18*e,lerp(.18,.10,r)),g:lerp(20,6,r)})});
 c.set(h.set(out.L.G,out.L.k,st.P),st.P);st.tw.set(r)}});
