import {start,pose,V,rot,X,tower,pulley,link,box,add,rod,steel,chrome,dark,vinyl,fk,cuff,out,lerp} from './_f_glutes_core_neck.js';
const ZT=7.4,tw=tower({z:ZT,h:15.5,travel:3.0}),PU=V(0,1.15,ZT-1.35);
add(box(.9,1.3,.5),steel,V(0,1.15,ZT-.8));for(const s of [1,-1])add(box(.12,1.0,1.0),steel,V(.2*s,1.15,PU.z+.25));const pu=pulley(PU),cb=link(.06,dark),st=cuff();
const HB=V(0,10.2,ZT-1.75);for(const s of [1,-1])rod(V(1.6*s,HB.y,HB.z),V(1.6*s,HB.y,ZT-.2),.13,chrome);rod(V(-1.75,HB.y,HB.z),V(1.75,HB.y,HB.z),.15,chrome);
let L0=0;
start({primary:'glutes',secondary:[],cam:[27,6,-24],rects:tw.rects,update(r){const H=V(-.1,8.42,-.35),p=30;
 pose({pelvis:H,pitch:p,neck:-8,head:-8,arm:(S,s)=>({G:V(1.05*s,HB.y,HB.z),k:V(-s,0,0),pole:V(s,-.8,-.2)}),
  leg:(h,s)=>s<0?{A:V(-1.05,.71,-.1),pole:V(-.1,0,1)}:fk(h,1,lerp(26,-33,r),lerp(35,14,r)+8*Math.sin(Math.PI*r),2,lerp(-9,14,r)-22*Math.sin(Math.PI*r))});
 const e=st.set(out.legL.K,out.legL.A,PU),a=PU.clone().add(V(0,-.42,0));cb.set(e,a);tw.set(r)}});
