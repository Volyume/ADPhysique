import {start,pullstation,pu,V,lerp,ring,early,ss,out,D} from './_wA.js';
const y=21.4,YB=26.4,rects=pullstation({y:YB}),R=[ring(),ring()];
start({primary:'back',secondary:['biceps'],cam:[-20,4,-31],cam2:[31,5,-12],setup:{cam:[-34,3,8]},fault:{red:['hips'],cam:[-30,3,15],phase:early},rects,update(r,m){const a=lerp(0,78,ss(.1,1,r))*D;
 pu(r,{y,m,kick:1,arm:(S,s,{b,g})=>({G:V(lerp(2.2,2.35,r)*s,y-1.5*g+.12*b,.5*g+.75*b),k:V(Math.cos(a)*s,0,-Math.sin(a)),pole:V(.4*s,-1,lerp(.8,.05,r))})});
 ['L','R'].forEach((k,i)=>{const s=i?-1:1,g=1-m.set,b=m.bad,G=V(lerp(2.2,2.35,r)*s,y+.12*b,.75*b);R[i].put(g?V(2.2*s,y,0):G,g?V(s,0,0):out[k].k,V(2.3*s,YB,0))})}});
