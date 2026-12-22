import {chestF} from './_f_glutes_core_neck.js';
import {start,pose,V,D,lerp,plank,palm,out,bandLink,toes,DIM} from './_wB.js';
const Z=5.0,X=2.75,b=[bandLink(.62,.1),bandLink(.62,.1)],m=bandLink(.8,.1),e=[bandLink(.7,.1),bandLink(.7,.1)],u=[bandLink(.62,.1),bandLink(.62,.1)];
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[24,11,26],cam2:[-27,15,14],setup:{cam:[-27,15,14]},fault:{red:['upper_back','shoulders'],mode:'redo',cam:[34,9,15]},follow:0,rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set,toe=V(0,.12,-8.4),phi=lerp(68,82,r),clav={e:4*x,p:lerp(4,-6,r)+20*x},arm=(S,s)=>({...palm(X,Z,s,4),pole:V(s*1,.2,-1)});
 const sh=lerp(5.12,1.75,r)-.05*x,g=plank({kneel:j,toe,sh,phi,clav,arm});let P=g.P,pt=g.pt,sp=0;
 // mistake: the band drags the shoulders forward and the upper back rounds
 if(x>0){sp=36*x;const S0=sh;P=P.clone().add(V(0,.75*x,-.25*x));for(let i=0;i<8;i++){pose({pelvis:P,pitch:pt,spine:sp,neck:-14+10*x,head:-8+8*x,clav,arm,leg:(H,s)=>{const t=toes(V(s*.95,.12,-8.4),phi,s);return {A:t.A,foot:t.foot,pole:V(.05*s,-1,0)}}});pt-=(S0-out.L.S.y)/5.4/D*.8}}
 const c0=chestF(),w=c0.p,back=[w(-1.25,5.1,-1.0),w(1.25,5.1,-1.0)],n=c0.d(0,0,-1);m.set(back[0],back[1],n);
 [1,-1].forEach((s,i)=>{const c=back[s>0?1:0],k=w(2.02*s,4.9,-.42),h=V(X*s,.05,Z-.35);e[i].set(c,k,n);b[i].set(k,h,V(s,0,0));u[i].set(h.clone().add(V(-.45,-.0,0)),h.clone().add(V(.45,0,0)),V(0,1,0))})}});
