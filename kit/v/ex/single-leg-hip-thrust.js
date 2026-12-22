import {start,pose,V,lerp,layY,tk,headRest,flatHand,bodyShadow,fk} from './_f_glutes_core_neck.js';
start({primary:'glutes',secondary:['hamstrings'],cam:[29,7,16],cam2:[24,8,-24],setup:{cam:[29,7,16]},fault:{red:['hips','lower_back'],cam:[-26,10,20]},rects:bodyShadow,update(r,m){const b=m.bad,q=1-m.set;
 const p=-90-lerp(0,24,r),H=V(0,layY(p),0),A=V(1.35,.71,3.35);H.z=-tk(5.4,-1,p).z+tk(5.4,-1,-90).z;const N=headRest(H,p);H.y-=.25*b;
 pose({pelvis:H,pitch:p,roll:17*b,twist:17*b,...N,arm:(S,s)=>flatHand(S,s),
  leg:(h,s)=>s<0?fk(h,-1,lerp(90+lerp(38,26,r),164,q)-7*b,lerp(5,132,q),2+2*q-7*b,lerp(20,32,q)):{A,pole:V(.12,1,.25)}})}});
