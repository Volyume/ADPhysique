import {curl,link,out,V,band,dhandle} from './_wM.js';
const m0=band(),h=[1,-1].map(()=>dhandle(m0)),b=[1,-1].map(()=>link(.1,m0));link(.1,m0).set(V(-1.95,.1,.45),V(1.95,.1,.45));
curl({mis:'elbow',g:12,g1:4,u0:2,ux:.13,fa:[12,136],fx:[.2,.08],st:1.25,cam:[20,5,30],cam2:[-30,5,14],fault:{cam:[32,5,13]}},()=>['L','R'].forEach((k,i)=>{const F=V(i?-1.95:1.95,.1,.45);b[i].set(h[i].set(out[k].G,out[k].k,F),F)}));
