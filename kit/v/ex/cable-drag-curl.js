import {drag,link,dark,cbar,holdBar,pulleyAt} from './_wM.js';
const st=pulleyAt({}),bar=cbar(3.0),c=link(.06,dark);
drag({cam:[33,7,7],cam2:[-27,8,20],setup:{cam:[33,7,7]},rects:st.rects},r=>{holdBar(bar);bar.quaternion.identity();c.set(bar.aim(st.P),st.P);st.tw.set(r)});
