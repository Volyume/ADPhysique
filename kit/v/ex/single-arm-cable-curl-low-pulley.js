import {start,V,lerp,link,dark,out,pose,dir,fk,hang,dhandle,redSide,vSlouch,stand,pulleyAt} from './_wM.js';
// back to a low pulley, feet level, arm hanging straight down by the side
const st=pulleyAt({x:2.7,y:1.3,z:-5.6,travel:3.6}),h=dhandle(),c=link(.06,dark);redSide(1);
start({cam:[24,5,27],cam2:[33,6,-9],setup:{cam:[24,5,27]},fault:{red:['shoulders','front_delts'],cam:[34,6,9]},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({...vSlouch({pelvis:V(0,8.55,.1),pitch:2,clav:{e:-1+4*b}},q),thumb:{R:.4},leg:stand(1.3),arm:(S,s)=>s<0?hang(S,s):fk(S,s,{u:dir(s,-4+56*b,.10),fa:dir(s,lerp(5,131,r)+20*b,lerp(.12,.05,r)),g:lerp(12,4,r)+70*q})});
 c.set(h.set(out.L.G,out.L.k,st.P),st.P);st.tw.set(r)}});
