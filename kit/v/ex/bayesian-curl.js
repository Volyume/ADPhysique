import {start,V,lerp,ss,link,dark,out,pose,dir,fk,hang,dhandle,redSide,vHinge,pulleyAt} from './_wM.js';
// back to a low pulley, split stance, upper arm held behind the trunk
const st=pulleyAt({x:2.75,y:1.5,z:-7.4,travel:3.6}),h=dhandle(),c=link(.06,dark);redSide(1);
start({cam:[31,6,13],cam2:[22,6,-26],setup:{cam:[31,6,13]},fault:{red:['shoulders','front_delts'],cam:[34,6,6]},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,8.42,.2-.5*q),pitch:5-3*q,spine:8*q,neck:-3+5*q,thumb:{R:.4},clav:{L:{e:-2+3*b,p:-6+12*b},R:{e:-1}},leg:(H,s)=>({A:V(1.2*s,.71,s>0?-1.3:1.7),pole:V(.1*s,0,1)}),
  arm:(S,s)=>s<0?hang(S,s):fk(S,s,{u:dir(s,-27+72*b+22*q,.10),fa:dir(s,lerp(-17,113,r)+20*b+24*q,lerp(.12,.05,r)),g:lerp(12,4,r)})});
 c.set(h.set(out.L.G,out.L.k,st.P),st.P);st.tw.set(r)}});
