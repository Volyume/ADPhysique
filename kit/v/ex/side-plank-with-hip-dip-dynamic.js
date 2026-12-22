import {start,pose,V,D,lerp,ss,rot,out,DIM,armFK} from './_wD2.js';
const Z=V(0,0,1),EL=V(-5.6,.5,.05),REP=t=>{t=t*1.4-.1;return t<=0||t>=4.6?0:t<1.9?ss(0,1.9,t):t<2.3?1:1-ss(2.3,4.3,t)};
// lies on the right side, head to -x. starts at the top, hip dips towards the floor and comes back. mistake: chest rolls forward
start({primary:'abs',secondary:[],first:'lower',cam:[7,6,33],cam2:[-24,9,26],setup:{cam:[7,6,33]},fault:{red:['shoulders','upper_back'],cam:[-13,9,30]},reps:1.4,phase:REP,rects:[[-5.6,1.6,1.2,4],[7.5,.6,2,2.4],[1,0,9,2.2]],
 update(r0,m){const b=m.bad,q=1-m.set,r=(1-.72*r0)*(1-q),hy=lerp(1.95,3.62,r),ro=lerp(83,74.2,r),A=V(7.2,.5,0);let side=lerp(-40,0,r),x=0,wd=0;
 const go=()=>pose({pelvis:V(x,hy,0),roll:ro,side,twist:-38*b,yaw:0,neck:8*b,head:0,clav:{R:{e:4,p:4+8*b},L:{e:-3,p:10*b}},
  arm:(S,s)=>{if(s<0)return armFK(S,s,{u:EL.clone().sub(S),fa:V(.05,-.05,1),g:176,curl:.1});
   const t=out.legL?out.legL.K.clone().sub(out.legL.H).normalize():V(1,-.2,0),h=out.legL?out.legL.H.clone().addScaledVector(t,.75).addScaledVector(V(-t.y,t.x,0),1.02):S.clone().add(V(5.9,-1,0));return {G:h,f:V(t.x,t.y,.12),k:V(0,.1,1),pole:V(-.2,1,-.35),curl:.2,gp:.1}},
  leg:(h,s)=>({A:A.clone().add(s<0?V(0,0,0):V(.05,.93,0)),pole:V(0,.0,1),foot:rot(Z,86).multiply(rot(V(1,0,0),8))})});
 for(let i=0;i<26;i++){go();const S=out.R.S,w=42*q*D+wd,Lu=DIM.LUP-.02;side+=(EL.y+Lu*Math.cos(w)-S.y)*-6;x+=(EL.x+Lu*Math.sin(w)-S.x);if(!q)wd=Math.min(.12,Math.max(-.4,wd+(out.legR.H.distanceTo(A)-7.9)*.14))}go()}});
