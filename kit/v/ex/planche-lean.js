import {start,V,lerp,ss,pu,palm,out} from './_wH.js';
const X=2.5,Z=3.05,W=Z-.9,TZ=-9.0,R=5.12,hold=t=>t<.1?0:t<1.4?ss(.1,1.4,t):t<3.3?1-.035*Math.sin(Math.PI*(t-1.4)/.95)**2:t<4.5?1-ss(3.3,4.5,t):0;
// arms locked, shoulders travel ahead of the hands until the heels tip over the toes
start({primary:'chest',secondary:['front_delts','abs'],phase:hold,cam:[31,5,14],cam2:[-29,8,19],setup:{cam:[31,5,14]},fault:{red:['elbows'],cam:[35,5,8],phase:u=>u<.18?[ss(0,.18,u),0,1]:u<.32?[1,ss(.18,.32,u),1]:u<.5?[1,1,1]:u<.66?[1,1-ss(.5,.66,u),1]:u<.8?[1,0,0]:[1-ss(.8,.98,u),0,0]},follow:0,rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[.95,TZ+.4,.9,1],[-.95,TZ+.4,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set,phi=lerp(40,87,r)+18*j,
  o=sh=>pu({toe:V(0,.12,TZ),sh,phi,kneel:j,neck:-16,head:-9,clav:{e:2,p:10},arm:(S,s)=>({...palm(X,Z,s,-24),pole:V(s*lerp(.35,.8,x),.25,-1)})});
 let sh=4.95;for(let i=0;i<4;i++){o(sh);const dz=out.L.S.z-W,dx=X-Math.abs(out.L.S.x);sh+=(Math.sqrt(Math.max(4,R*R-dz*dz-dx*dx))+.16-sh)*.9}o(sh-1.15*x)}});
