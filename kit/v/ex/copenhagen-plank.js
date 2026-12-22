import {keepAmber} from './_vf.js';
import {start,pose,V,D,Z,X,lerp,ss,rot,out,DIM,armFK,HOLD,box,add,steel,vinyl,bx} from './_wJ.js';
// lies on the right side, head to -x, top (left) ankle on a bench. hips and lower leg lift into one straight line
const TOP=4.3,BX=8.0,EL=V(-5.6,.5,.05);add(box(2.7,.55,6.4,.24),vinyl(),V(BX,TOP-.275,0));for(const z of [2.5,-2.5]){bx(.5,TOP-.7,.5,steel,BX,(TOP-.7)/2+.1,z);bx(3.2,.42,.6,steel,BX,.23,z)}bx(.6,.45,5,steel,BX,TOP-.75,0);
let ex=0;const A=V(BX-.55,TOP+.52,0);
keepAmber({13:.95});start({primary:'abs',secondary:['glutes'],cam:[4,7,34],cam2:[-24,10,25],setup:{cam:[4,7,34]},follow:0,...HOLD,fault:{red:['abs','lower_back'],cam:[-9,9,33]},rects:[[-5.6,1.6,1.2,4],[1,0,7,2.2],[BX,2.5,3.2,.6],[BX,-2.5,3.2,.6]],
 update(r0,m){const b=m.bad,q=1-m.set,r=r0*(1-.5*b),hy=lerp(1.35,4.0,r),ro=lerp(92,83,r);let side=lerp(-28,0,r),x=0;
 const go=()=>pose({pelvis:V(x,hy,0),roll:ro,side,twist:-26*b,yaw:0,neck:0,head:0,clav:{R:{e:4,p:4},L:{e:-3,p:6*b}},
  arm:(S,s)=>{if(s<0)return armFK(S,s,{u:EL.clone().sub(S),fa:V(.05,-.05,1),g:176,curl:.1});
   const t=out.legL?out.legL.K.clone().sub(out.legL.H).normalize():V(1,.1,0),h=out.legL?out.legL.H.clone().addScaledVector(t,.75).addScaledVector(V(-t.y,t.x,0),1.02):S.clone().add(V(5.9,-1,0));return {G:h,f:V(t.x,t.y,.12),k:V(0,.1,1),pole:V(-.2,1,-.35),curl:.2,gp:.1}},
  leg:(h,s)=>{if(s>0&&q>0){const e=ss(0,1,1-q);return {A:V(h.x+7.75,1.6,.1).lerp(A,e).add(V(-1.7*Math.sin(Math.PI*e),1.3*Math.sin(Math.PI*e),.5*Math.sin(Math.PI*e))),pole:V(0,.4,1),foot:rot(Z,86).multiply(rot(X,8))}}if(s>0)return {A,pole:V(0,.05,1),foot:rot(Z,86).multiply(rot(X,8))};const lo=lerp(.62,2.75-.5*b,r),L=7.9,dy=h.y-lo;return {A:V(h.x+Math.sqrt(L*L-dy*dy),lo,.05),pole:V(0,.0,1),foot:rot(Z,86).multiply(rot(X,8))}}});
 // the hips slide until the top leg is straight, the side bend puts the shoulder above the elbow
 for(let i=0;i<28;i++){go();const S=out.R.S,h=out.legL.H;x+=(A.x-Math.sqrt(7.9*7.9-((q>0?lerp(1.35,4.0,0):h.y)+(q>0?h.y-hy:0)-A.y)**2)-h.x)*.8;side+=(EL.y+DIM.LUP-.02-S.y)*-5;ex=S.x}EL.x=ex;go()}});

