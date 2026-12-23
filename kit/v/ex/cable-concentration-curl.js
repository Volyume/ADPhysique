import {tower,pulley,V,link,dark,out,dhandle,sideStation} from './_wM.js';
import {concentration} from './_wM_conc.js';
const st=sideStation(tower,pulley,1.35,2.4,3,-7.6,3.9),h=dhandle(),c=link(.06,dark);
concentration({cam:[6,13,31],cam2:[27,13,17],rects:st.rects},r=>{c.set(h.set(out.L.G,out.L.k,st.P),st.P);st.tw.set(r)});
