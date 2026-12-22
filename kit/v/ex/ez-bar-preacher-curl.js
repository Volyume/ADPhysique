import {start,V,lerp,out} from '../kit.js';
import {pose,dir,fk,ez,holdBar,EZX,EZY,EZA,preacher,PRE,preLeg,vOff} from './_e_arms.js';
const pb=preacher(),bar=ez();
start({primary:'biceps',secondary:[],cam:[17,13,27],cam2:[-29,12,13],setup:{cam:[17,13,27]},fault:{red:['shoulders','elbows'],cam:[33,9,9]},rects:pb.rects,update(r,m){const b=m.bad,q=1-m.set,
 go=(b,q)=>pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,clav:PRE.clav,...vOff(Math.max(b,q),b),leg:preLeg,arm:(S,s)=>fk(S,s,{u:dir(s,PRE.A+34*b+30*q,-.02),fa:dir(s,PRE.A+lerp(13,126,r)+12*b+30*q,-.02),g:EZA,gx:EZX})});
 go(0,0);pb.fit(out.L);if(b||q)go(b,q);holdBar(bar,EZY)}});
