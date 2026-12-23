import {V,link,out,dhandle,band} from './_wM.js';
import {concentration} from './_wM_conc.js';
// band under the foot of the working side
const m0=band(),h=dhandle(m0),b=link(.1,m0),F=V(2.12,.12,3.75);link(.1,m0).set(F,V(3.75,.08,3.75));
concentration({cam:[6,13,31],cam2:[27,13,17],rects:[]},()=>{b.set(h.set(out.L.G,out.L.k,F),F)});
