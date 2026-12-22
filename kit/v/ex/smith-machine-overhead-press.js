import {start,pose,V,lerp,ss,TS,barArm,barPath,headBack,reachY,VA,rot,Y} from './_wF.js';
import {smith,liveFeet,stepK} from './_i_legs.js';
const BZ=1.45,{bar,rects}=smith(BZ,-1,{plates:[[2.25,.42]],TOP:21.5});
// feet: under the bar in the mistake, stepping forward to put it right
const phase=u=>u<.26?[ss(.02,.26,u),1,1]:u<.38?[1,1,1]:u<.52?[1-ss(.38,.52,u),1,1]:u<.66?[0,1-ss(.52,.66,u),1]:u<.81?[ss(.66,.81,u),0,0]:u<.84?[1,0,0]:[1-ss(.84,.985,u),0,0];
const phase0=u=>u<.10?[0,ss(0,.10,u),1]:phase((u-.10)/.90);
start({secondary:TS,cam:[19,4,33],cam2:[-27,6,24],setup:{cam:[-26,5,26]},rects,fault:{red:['lower_back'],cam:[19,6,-30],phase:phase0},update(r,M){const x=M.bad,j=1-M.set,h=headBack(r),fz=lerp(.35,-1.15,x),zp=lerp(0,.95,ss(.45,1,r))*(1-x);
 let G=null;const st=stepK(1-x,1,[[.05,.5],[.5,.95]],x>0&&x<1&&r===0?.4:0),sr=stepK(1-x,-1,[[.05,.5],[.5,.95]],x>0&&x<1&&r===0?.4:0);
 pose({pelvis:V(0,8.52-1.1*j-.06*x,lerp(0,.3,r)*(1-x)+zp*.35-.7*j+.35*x),pitch:-1-3*h+4*zp-9*x-3*x*r,spine:-13*x,neck:-13*h+2*r+9*x,head:-9*h,clav:{e:lerp(0,17,r)},
  arm:(S,s)=>{G??=V(0,lerp(14.15-1.1*j,S.y+reachY(.58,BZ-S.z),r),BZ);return VA.grab(barArm(G,r,2.75)(S,s),s,Math.max(0,j-.0)*0,V(0,0,0))},
  leg:(H,s)=>{const q=s>0?st:sr;return {A:V(1.45*s,.71+q.y,lerp(-.05,.8,q.k)),pole:V(.12*s,0,1)}}});bar.position.copy(G);liveFeet(rects)}});
