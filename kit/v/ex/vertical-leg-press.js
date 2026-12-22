import {start,pose,V,D,lerp,ss,rot,X,Y,group,bx,rod,cyl,pad,steel,dark,chrome,plate,stepK} from './_wC.js';
import {chain} from './_f_glutes_core_neck.js';
// lies under the platform, which slides straight up and down on four upright rails
const HY=2.05,x0=3.1,RZ=[-1.55,2.15],TOP=14.6,sl=group();pad(3.0,.6,8.6,0,.75,-3.4);bx(2.6,.3,8.2,steel,0,.32,-3.4);const hr=pad(1.9,.5,1.7,0,1.1,-6.75);hr.rotation.x=.18;
for(const s of [1,-1]){for(const z of RZ){rod(V(x0*s,.3,z),V(x0*s,TOP,z),.19,chrome);bx(.6,.6,.6,steel,x0*s,.3,z);bx(.6,.45,.6,steel,x0*s,TOP,z);bx(.75,.95,.75,dark,x0*s,.75,z,sl)}bx(.6,.4,6.4,steel,x0*s,.2,.3);bx(.45,.45,3.9,steel,x0*s,TOP,.3);bx(.4,.4,3.9,steel,x0*s,.75,.3,sl);
 rod(V((x0-.2)*s,.75,.3),V((x0+1.75)*s,.75,.3),.2,chrome,sl);for(let i=0;i<2;i++){cyl(1.65,.4,plate,sl,V((x0+.55+i*.46)*s,.75,.3));cyl(1.4,.44,dark,sl,V((x0+.55+i*.46)*s,.75,.3))}
 rod(V(2.35*s,.5,.05),V(2.35*s,2.35,.05),.17,dark);bx(1.6,.35,.45,steel,2.4*s,.35,.05)}
for(const z of RZ){bx(2*x0,.4,.5,steel,0,.2,z);bx(2*x0,.45,.5,steel,0,TOP,z)}bx(2*x0,.35,3.9,steel,0,.2,.3,sl);for(let i=0;i<6;i++)bx(5.0,.05,.14,dark,0,.01,-1.3+i*.64,sl,.02);bx(.45,.7,3.7,steel,1.5,.6,.3,sl);bx(.45,.7,3.7,steel,-1.5,.6,.3,sl);
const base=rot(X,-180),U=V(0,HY,0).add(V(0,0,0));
start({primary:'quads',secondary:['glutes','hamstrings'],cam:[31,8,10],cam2:[-27,12,18],setup:{cam:[31,8,10]},fault:{red:['lower_back','hips'],cam:[34,4,-3],phase:u=>u<.14?[.45*ss(0,.14,u),0,1]:u<.30?[.45*(1-ss(.16,.30,u)),ss(.17,.30,u),1]:u<.46?[0,1,1]:u<.60?[0,1-ss(.46,.60,u),1]:u<.78?[ss(.60,.78,u),0,1]:u<.82?[1,0,1]:[1-ss(.82,.985,u),0,1]},rects:[[0,-3.4,2.6,8.2],[x0,.3,.6,6.4],[-x0,.3,.6,6.4]],update(r,m){const b=m.bad,q=1-m.set,t=lerp(4.15,7.5,r)-.55*b;
 // the pelvis rolls up, the upper back stays on the pad
 const p=-90-31*b,sp=50*b,H0=V(0,HY,0),up=H0.clone().add(chain(-90,0)(5.2,-.85)),H=b>0?up.clone().sub(chain(p,sp)(5.2,-.85)):H0;
 pose({pelvis:H,pitch:p+2*q,spine:sp+7*q,neck:9+9*q-10*b,head:6+7*q-6*b,clav:{e:-3},arm:(S,s)=>({G:V(2.35*s,1.55,.05),k:V(0,1,0),pole:V(1*s,.3,-.2)}),leg:(h,s)=>{const k=stepK(m.set,s,[[.3,.6],[.62,.92]],.55);return {A:V(s*lerp(1.15,1.6,k.k),HY+t-k.y,lerp(.75,.45,k.k)),pole:V(.3*s,.0,-1),foot:base.clone().multiply(rot(Y,8*s))}}});
 sl.position.y=HY+t+.71}});
