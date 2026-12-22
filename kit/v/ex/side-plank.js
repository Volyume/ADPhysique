import {start,pose,V,D,lerp,ss,rot,out,DIM} from './_f_glutes_core_neck.js';
import {fk} from './_e_arms.js';
const Z=V(0,0,1),EL=V(-5.6,.5,.05);
// lying on the right side, head to -x. h: hip height, lo: lower ankle
start({primary:'abs',secondary:[],cam:[7,6,33],cam2:[-24,9,26],setup:{cam:[7,6,33]},fault:{red:['hips','lower_back']},reps:1.4,rects:[[-5.6,1.6,1.2,4],[7.5,.6,2,2.4],[1,0,9,2.2]],phase:t=>{t=t*1.4-.1;return t<=0||t>=4.5?0:t<1.1?ss(0,1.1,t):t<3.3?1:1-ss(3.3,4.5,t)},
 update(r0,m){const b=m.bad,q=1-m.set,r=r0*(1-.72*b),hy=lerp(1.95,3.62,r),ro=lerp(83,74.2,r),A=V(7.2,.5,0);let side=lerp(-40,0,r),x=0;const u=()=>V(-Math.sin(ro*D),Math.cos(ro*D),0),d=()=>V(-Math.cos(ro*D),-Math.sin(ro*D),0);
 const go=()=>pose({pelvis:V(x,hy,0),roll:ro,side,twist:24*b,neck:0,head:0,clav:{R:{e:4,p:4},L:{e:-3,p:0}},
  arm:(S,s)=>{if(s<0)return fk(S,s,{u:EL.clone().sub(S),fa:V(.05,-.05,1),g:176,curl:.1});
   const t=out.legL?out.legL.K.clone().sub(out.legL.H).normalize():V(1,-.2,0),b=V(1,-.12,.03).normalize(),h=out.legL?out.legL.H.clone().addScaledVector(t,.75).addScaledVector(V(-t.y,t.x,0),1.02):S.clone().add(V(5.9,-1,0));return {G:h,f:V(t.x,t.y,.12),k:V(0,.1,1),pole:V(-.2,1,-.35),curl:.2,gp:.1}},
  leg:(h,s)=>({A:A.clone().add(s<0?V(0,0,0):V(.05,.93,0)),pole:V(0,.0,1),foot:rot(Z,86).multiply(rot(V(1,0,0),8))})});
 for(let i=0;i<(q?20:9);i++){go();const S=out.R.S;const w=42*q*D,Lu=DIM.LUP-.02;side+=(EL.y+Lu*Math.cos(w)-S.y)*-6;x+=(EL.x+Lu*Math.sin(w)-S.x)}go()}});
