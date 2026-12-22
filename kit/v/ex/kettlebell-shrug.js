import {start,V,D,pose,lerp,rot,kbell,hang,shrug,drop} from './_l_kb.js';
const kb=[kbell(),kbell()];
start({primary:'traps',secondary:[],cam:[19,9,-28],cam2:[24,6,28],setup:{cam:[24,6,28]},fault:{red:['elbows','biceps'],cam:[20,6,30]},update(r,m){const b=m.bad,q=1-m.set;pose({pelvis:V(0,8.55,0),pitch:2,spine:22*q,neck:10*q,head:-1+4*q,clav:{e:lerp(-6,19,r)-6*b,p:10*q},leg:(h,s)=>({A:V(1.2*s,.71,0),pole:V(.12*s,0,1),foot:rot(V(0,1,0),8*s)}),arm:(S,s)=>{const x=3.2*s,z=.25;return {G:V(x+.25*b*s,drop(S,x,z)+1.5*b,z),k:V(0,0,1),pole:V(.3*s+.9*b*s,0,-1)}}});hang(kb[0],'L');hang(kb[1],'R')}});
