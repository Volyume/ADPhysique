import {V,link,out,band} from './_wM.js';
import {uprow} from './_wMlat.js';
import {dhandle} from './_e_arms.js';
const m0=band(),h=[0,1].map(()=>dhandle(m0)),b=[0,1].map(()=>link(.1,m0));link(.1,m0).set(V(-1.75,.1,.5),V(1.75,.1,.5));
uprow({gx:1.9,st:1.05},()=>['L','R'].forEach((k,i)=>{const F=V(i?-1.75:1.75,.1,.5);b[i].set(h[i].set(out[k].G,out[k].k,F),F)}));
