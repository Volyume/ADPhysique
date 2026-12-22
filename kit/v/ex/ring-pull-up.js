import {start,pullstation,pu,V,lerp,ring,ss,out,D} from './_wA.js';
const y=21.4,YB=26.4,rects=pullstation({y:YB,x:7.1}),R=[ring(),ring()];
start({primary:'back',secondary:['biceps'],cam:[-17,4,-33],cam2:[31,5,-12],setup:{cam:[-34,3,8]},fault:{red:['shoulders','elbows']},rects,update(r,m){const b=m.bad,a=lerp(0,80,ss(.1,1,r))*(1-.75*b)*D,gx=lerp(2.45,2.4,r)+2.1*b,gy=y+(YB-y)*.10*b;
 pu(r,{y,m,mod:P=>{P.pelvis.y-=1.25*b},arm:(S,s,{g})=>({G:V(gx*s,gy-1.5*g,.5*g),k:V(-Math.cos(a)*s,0,-Math.sin(a)),pole:V(lerp(.85,.45,r)*s+.5*s*b,-1+.2*b,lerp(.5,.0,r))})});
 ['L','R'].forEach((k,i)=>{const s=i?-1:1,g=1-m.set;R[i].put(V(gx*s,gy,0),g?V(-s,0,0):out[k].k,V(2.3*s,YB,0))})}});
