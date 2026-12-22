import {start,V,lerp,out,barbell} from '../kit.js';
import {pose,dir,fk,holdBar,preacher,PRE,preLeg,vOff} from './_e_arms.js';
const pb=preacher(),bar=barbell({plates:[[1.45,.38]],half:8.0,grip:5.4});
start({primary:'biceps',secondary:[],cam:[17,13,27],cam2:[-29,12,13],setup:{cam:[17,13,27]},fault:{red:['shoulders','elbows'],cam:[33,9,9]},rects:pb.rects,update(r,m){const b=m.bad,q=1-m.set,
 go=(b,q)=>pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,clav:PRE.clav,...vOff(Math.max(b,q),b),leg:preLeg,arm:(S,s)=>fk(S,s,{u:dir(s,PRE.A+34*b+30*q,0),fa:dir(s,PRE.A+lerp(13,126,r)+12*b+30*q,0),gx:2.2})});
 go(0,0);pb.fit(out.L);if(b||q)go(b,q);holdBar(bar)}});
