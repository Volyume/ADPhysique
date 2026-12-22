import {start,V,lerp,pose,dir,fk,stand,link,dark,cbar,holdBar,pushStation,PUSH,VA} from './_wL.js';
const st=pushStation(),bar=cbar(2.7),c=link(.06,dark);
start({...PUSH,cam:[33,7,-7],cam2:[-32,9,-12],fault:{red:['elbows','shoulders'],cam:[19,9,-27]},rects:st.rects,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.5,-.4),pitch:7-4*j,spine:7*j,neck:-2,clav:{e:-3+4*x,p:4*x},leg:stand(1.3),arm:(S,s)=>{const o=fk(S,s,{u:dir(s,2+28*j,.05),fa:dir(s,lerp(112,12,r)+8*j,-.04),g:0,gx:1.95});if(x){o.G.y+=.75*x;o.G.z+=.35*x;o.pole=o.pole.clone().normalize().lerp(V(1.3*s,.1,-.35),.85*x);o.f=null}return o}});
 holdBar(bar);bar.quaternion.identity();c.set(bar.aim(st.P),st.P);st.tw.set(r)}});
