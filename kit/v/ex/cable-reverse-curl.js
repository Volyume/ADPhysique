import {curl,link,dark,cbar,holdBar,pulleyAt} from './_wM.js';
const st=pulleyAt({}),bar=cbar(3.0),c=link(.06,dark);
curl({secondary:['forearms'],mis:'wrist',g:180,gx:2.15,ux:.07,fa:[20,127],fx:[0,0],hinge:12,cam:[33,7,7],cam2:[-27,8,20],setup:{cam:[33,7,7]},fault:{cam:[33,7,3]},rects:st.rects},r=>{holdBar(bar);bar.quaternion.identity();c.set(bar.aim(st.P),st.P);st.tw.set(r)});
