import {V,lerp,link,dark,out,redSide,pose} from './_wM.js';
import {start,cabArm,sideLow,dhandle,handOnHip} from './_wMlat.js';
// the far (left) arm works: the handle starts across the front of the opposite thigh
const st=sideLow(),h=dhandle(),c=link(.06,dark);redSide(1);
start({cam:[9,5,38],cam2:[31,6,22],setup:{cam:[9,5,38]},fault:{red:['traps'],cam:[5,6,36]},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set,H=V(0,8.55,0);
 const th=lerp(-27,86,r)+9*q+8*b;pose({pelvis:H,side:7*b,spine:20*q,neck:10*q,thumb:{R:.3},clav:{L:{e:lerp(-2,3,r)+24*b,p:lerp(13,0,r)},R:{e:0}},leg:(H,s)=>({A:V(1.35*s,.71,0),pole:V(.1*s,0,1)}),
  arm:(S,s)=>s<0?handOnHip(H,s):cabArm(S,s,th,lerp(.52,.18,r),lerp(.62,.34,r))});
 const o=out.L,e=h.put(o.G,o.k,st.P.clone().sub(o.G));c.set(e,st.P.clone().add(V(.35,.2,0)));st.tw.set(r)}});
