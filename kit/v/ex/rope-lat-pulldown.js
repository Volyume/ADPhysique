import {start,pose,V,lerp,reach,lap,ss,station,pdLeg,rope,out,snap} from './_wA.js';
const st=station(20.6),rp=rope(2.5,.15,-1);let O0;
start({primary:'back',secondary:['biceps'],cam:[-27,8,-24],cam2:[-34,6,12],setup:{cam:[-34,6,12]},fault:{red:['lower_back','hips'],cam:[-33,7,-10]},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 const sp=ss(.3,1,r);
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-10,r)-29*b+4*q,neck:lerp(-6,2,r)+10*b,head:lerp(-10,0,r),clav:{e:lerp(17,-3,r)-15*Math.min(1,q*1.6),p:lerp(2,-6,r)},
  arm:(S,s)=>reach({G:V(lerp(.6,2.55,sp)*s,lerp(16.9,10.5,r)-.6*b,lerp(1.15,1.75,r)-1.8*b),k:V(-.25*sp*s,lerp(.35,1,r),lerp(-1,-.35,r)),pole:V(lerp(.6,.5,r)*s,-.8,lerp(.8,-.55,r))},q,{...lap(s,5.6,1.15),via:V(4.0*s,12.3,3.4)}),leg:pdLeg});
 if(!q&&!b&&r===0)O0=snap(out);rp.set(q>0&&O0?O0:out,st.eye);st.tw.set(r)}});
