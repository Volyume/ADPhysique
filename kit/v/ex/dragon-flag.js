import {start,pose,V,D,X,lerp,ss,rot,chain,legFK,out,DIM,bench,win,thumb} from './_wJ.js';
import {headRest} from './_f_glutes_core_neck.js';
// lies on a bench, hands hold its edges beside the head. the straight body turns about the upper back
const TOP=4.4,bn=bench({y:TOP,z0:1.3,z1:-9.0,w:2.6}),ZB=-4.9,HZ=-7.6;
// back of the shoulder blades (height y up the spine) stays on the pad
const hip=(p,sp)=>{const c=chain(p,sp),a=c(5.55+.0,-.86),l=c(4.9,-.86);const o=Math.min(a.y,l.y);return V(0,TOP-.06-o,ZB-lerp(a.z,l.z,.4))};
start({primary:'abs',secondary:[],first:'lower',cam:[29,6,14],cam2:[-29,9,12],setup:{cam:[29,6,14]},follow:0,fault:{red:['hips','lower_back'],cam:[34,5,3]},rects:bn.rects,update(r,m){const b=m.bad,q=1-m.set;
 // tl = how far the trunk is off the pad, th = legs relative to the trunk (deg)
 const tl=lerp(66,13,r)*(1-q)*(1-b)+b*4,p=-90-tl,sp=6*tl/66,fold=62*b+18*Math.sin(Math.PI*q)*0,H=hip(p,sp*0),N=headRest(H,p,TOP);H.y=Math.max(H.y,TOP+.95);
 const up=win(q,0,.35);
 pose({pelvis:H,pitch:p,neck:N.neck,head:N.head,clav:{e:12},arm:(S,s)=>({G:V(1.42*s,TOP-.30,HZ),f:V(-.10*s,-.96,-.25),k:V(-.1*s,.25,-1),pole:V(.75*s,.75,-.25),curl:.8}),
  leg:(h,s)=>legFK(h,s,-p+fold,3+4*b,-3,34)})}});
