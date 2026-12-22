import {start,pose,V,lerp,ss,barbell,keys,stand,midFault} from './_wF.js';
const bar=barbell({plates:[[1.75,.42]],half:9.6,grip:6.2});
const by=r=>keys(r,[[0,14.2],[.28,17.0],[.5,18.45],[.74,17.2],[1,14.9]]),bz=r=>keys(r,[[0,1.5],[.28,1.62],[.5,.25],[.74,-1.15],[1,-1.05]]);
start({secondary:['side_delts','triceps'],cam:[23,7,29],cam2:[-31,8,16],setup:{cam:[-24,5,28]},samples:[0,.25,.5,.75,1],fault:{red:['triceps','elbows'],cam:[14,5,35],phase:midFault(.5)},update(r,M){const x=M.bad,j=1-M.set,h=ss(0,.2,r)*(1-ss(.34,.52,r)),f=ss(.5,.75,r),up=Math.sin(Math.PI*r);
 const G=V(0,by(r)+1.55*x-.5*j,bz(r)+.4*j);pose({pelvis:V(0,8.55-.1*j,-.0),pitch:1-2*h+2*f,spine:14*j,neck:8*j-12*h+9*f,head:-8*h+3*f,clav:{e:lerp(1,12,up)+4*x,p:-6*f},leg:stand(1.45),
  arm:(S,s)=>({G:V(3.5*s,G.y,G.z),k:V(-s,0,0),pole:V(s*lerp(.55,1,ss(0,.4,r)),-1,lerp(.5,-.12,ss(.2,.9,r)))})});bar.position.copy(G)}});
