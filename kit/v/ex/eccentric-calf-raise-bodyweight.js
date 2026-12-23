import {start,pose,V,D,lerp,ss,step,ball,toes,post,rot,Yx} from './_wK2.js';
import {redSide,relaxed} from './_c_squat_hinge.js';
import {fk} from './_i_legs.js';
// up on both feet, right foot comes off, slow way down on the left, right foot back on at the bottom
const h=1.7,x=.99,A0=-26,A1=40,R=step({y:h,z0:-.3,d:3,w:4.8}),ps=post(-3.6,1.6,14.6),gp=ps.grip(12.4),T=4.7;
const up=t=>t<.95?ss(.1,.95,t):t<1.45?1:t<4.0?1-ss(1.45,4.0,t)*.5-.5*(t-1.45)/2.55:0,off=t=>ss(1.0,1.4,t)*(1-ss(4.05,4.55,t));
redSide(1);start({primary:'calves',secondary:[],follow:0,phase:t=>t>=T||t<=0?0:t/T,samples:[0,.2,.3,.6,.84],views:[0,.3,.7],cam:[29,5,-22],cam2:[34,4,5],setup:{cam:[34,5,5]},
 fault:{red:['ankles','calves'],cam:[33,4,-9],phase:u=>u<.09?[lerp(0,.95,u/.09)/T,0,1]:u<.16?[lerp(.95,1.45,(u-.09)/.07)/T,ss(.12,.16,u),1]:u<.20?[lerp(1.45,4.0,((u-.16)/.04)**1.5)/T,1,1]:u<.32?[4.0/T,1,1]:u<.40?[lerp(4.0,4.6,(u-.32)/.08)/T,1-ss(.33,.39,u),1]:u<.42?[0,0,0]:u<.985?[lerp(0,4.68,(u-.42)/.565)/T,0,0]:[0,0,0]},rects:[...R,...ps.rects],update(r,mm){const t=(r>=1?0:r)*T,q=1-mm.set,a=lerp(A0,A1,up(t)),w=off(t),t0=k=>k*(k<0?-1.12:-.96);
 // setup: right foot steps up last, heels sink
 const sq=q>0?1-ss(.1,.8,mm.set):0,aL=q>0?lerp(A0,0,1-ss(.55,1,mm.set)):a;toes(t0(aL),0);const l=ball(V(x,h,0),aL,4),hz=-.45,X0=-.0+.55*w;
 const y=l.A.y+Math.sqrt(7.92**2-(x-(X0+.99))**2-(l.A.z-hz)**2)-.02;
 toes(t0(aL)*(1-Math.max(w,sq)),1);
 pose({pelvis:V(X0,y,hz-1.1*sq*0),pitch:2+5*sq,spine:8*q,neck:6*q,head:4*q,clav:{e:-2},arm:(S,s)=>s<0?gp(S,s):relaxed(S,s),leg:(H,s)=>{if(s>0)return {...l,pole:V(.08,0,1)};const on=ball(V(-x,h,0),aL,-4),F=fk(H,-1,8,62,2,18);let A=on.A,ft=on.foot,p=V(-.08,0,1);if(w>0){A=A.lerp(F.A,w);p.lerp(F.pole,w);ft=ft.clone().slerp(F.foot,w)}if(sq>0){const g=fk(H,-1,-4,30,0,10);A=A.lerp(g.A,sq);p.lerp(g.pole,sq);ft=ft.clone().slerp(g.foot,sq)}return {A,pole:p,foot:ft}}})}});
