import {start,pose,V,D,X,rot,lerp,pad,bx,rod,steel,dark,fk,chain} from './_wE.js';
// high bench, hips at its back edge, legs hang clear of the floor and swing up to level
const TOP=8.5,Hy=TOP+1.02;
pad(3.0,.6,7.4,0,TOP-.3,3.45);bx(1.6,.45,6.6,steel,0,TOP-.8,3.6);for(const [z,w] of [[2.2,4.2],[6.4,4.2]]){for(const s of [1,-1])bx(.6,TOP-1.0,.7,steel,1.6*s,(TOP-1)/2+.2,z);bx(w,.45,.8,steel,0,.24,z);bx(3.8,.45,.6,steel,0,TOP-1.2,z)}for(const s of [1,-1])bx(.5,.4,4.4,steel,1.6*s,2.0,4.3);
for(const s of [1,-1]){rod(V(1.2*s,TOP-1.2,6.5),V(1.95*s,TOP-1.2,6.5),.14,steel);rod(V(1.95*s,TOP-1.25,6.5),V(1.95*s,TOP+.75,6.5),.18,dark)}
start({primary:'glutes',secondary:['hamstrings'],cam:[29,8,-16],cam2:[31,6,10],setup:{cam:[31,6,10]},fault:{red:['lower_back'],cam:[33,7,-2]},rects:[[0,2.2,4.2,.8],[0,6.4,4.2,.8]],update(r,m){const b=m.bad,q=1-m.set,p=89+15*b,sp=-34*b-22*q,H=V(0,Hy,0);H.y+=.22*b;
 pose({pelvis:H,pitch:p,spine:sp,neck:-8+12*q+4*b,head:-10+8*q+2*b,clav:{e:5},arm:(S,s)=>({G:V(1.95*s,TOP-.05,6.5),k:V(0,1,0),f:V(0,-.05,1),pole:V(1*s,-.55,.1)}),
  leg:(h,s)=>fk(h,s,lerp(2,-90,r)-24*b+22*q,lerp(5,3,r)+34*q+4*b,1.5,lerp(4,34,r)-14*q)})}});
