import {start,V,lerp,ss,bench,layBent,headRest2,fk as leg} from './_f_glutes_core_neck.js';
import {pose} from './_e_arms.js';
const Y=4.4,b=bench({y:Y,z0:1.6,z1:-8.7});
// mistake: the legs drop fast, the back arches and they bounce into the next rep; then one slow, controlled lowering
const wrong=u=>u<.20?[ss(0,.20,u),0]:u<.24?[1,0]:u<.33?[1-((u-.24)/.09)**2,ss(.26,.33,u)]:u<.38?[0,1]:u<.50?[.5*ss(.38,.50,u),1-ss(.42,.50,u)]:u<.62?[.5+.5*ss(.50,.62,u),0]:u<.66?[1,0]:[u>.985?0:1-ss(.66,.98,u),0];
start({primary:'abs',secondary:[],cam:[28,13,16],cam2:[-27,11,17],setup:{cam:[28,13,16]},fault:{red:['lower_back','hips'],cam:[34,6,2],phase:wrong},rects:b.rects,update(r,m){const e=m.bad,q=1-m.set;
 const t=lerp(0,9,r)-26*e,p=-90-lerp(0,9,r)+13*e,H=layBent(p,t,Y),N=headRest2(H,p,t,Y);
 pose({pelvis:H,pitch:p,spine:t,...N,clav:{e:14,p:4},arm:(S,s)=>({G:V(1.17*s,Y-.42,-7.3),f:V(-.12*s,-1,-.25),k:V(0,-.2,1),pole:V(.75*s,1,-.1),curl:.7}),leg:(h,s)=>leg(h,s,lerp(96,176,r)-18*q-13*e,lerp(4,7,r)+64*q,2.5+19*q,30-20*q)})}});
