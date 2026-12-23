import {link,dark,cbar,out,pulleyAt} from './_wM.js';
import {uprow} from './_wMlat.js';
const st=pulleyAt({z:4.6}),bar=cbar(2.9),c=link(.06,dark);
uprow({gx:2.2,secondary:['biceps','traps'],cam:[31,6,13],cam2:[-25,8,24],setup:{cam:[31,6,13]},fault:{cam:[29,7,19]},rects:st.rects},r=>{bar.position.copy(out.L.G).setX(0);c.set(bar.aim(st.P),st.P);st.tw.set(r)});
