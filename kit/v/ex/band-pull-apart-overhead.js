import {start,pose,V,D,lerp,ss,out,link,add,THREE,rot} from './_wN.js';
import {BM} from './_h_pull.js';
import {DIM} from './_wN.js';
// arms overhead, band stretched out and slightly down in line with the head. mistake: the elbows bend, a pulldown in front of the face
const b0=link(.13,BM),hd=[0,1].map(()=>link(.15,BM)),L=5.93;
start({primary:'rear_delts',secondary:['back'],cam:[-18,8,-31],cam2:[23,7,28],setup:{cam:[24,6,27]},fault:{red:['elbows','biceps'],cam:[17,7,32]},update(r,m){const b=m.bad,q=1-m.set,a=lerp(9,50,r)*D;
 pose({pelvis:V(0,8.55,0),pitch:-1+2*q,spine:10*q,neck:5*q,clav:{e:lerp(17,6,r)-8*b,p:lerp(2,-12,r)},leg:(h,s)=>({A:V(1.4*s,.71,0),pole:V(.12*s,0,1),foot:rot(V(0,1,0),6*s)}),
  arm:(S,s)=>{const z=lerp(.55,.15,r),G=S.clone().add(V(Math.sin(a)*s*L,Math.cos(a)*L,z));if(b)G.lerp(V(4.35*s,S.y+1.75,1.75),b);if(q){const w=1-ss(0,1,1-q),e=V(2.9*s,S.y-1.2,4.3);G.lerp(e,w);G.z+=1.6*Math.sin(Math.PI*w)}return {G,k:V(-s,0,0),pole:V(.75*s,-.35,.45-.2*r).lerp(V(.7*s,-1,-.35),b)}}});
 const e=['L','R'].map(k=>out[k].G.clone().addScaledVector(out[k].k,.52));b0.set(e[0],e[1]);['L','R'].forEach((k,i)=>hd[i].set(out[k].G.clone().addScaledVector(out[k].k,-.62),e[i]))}});
