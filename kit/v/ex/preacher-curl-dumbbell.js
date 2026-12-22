import {start,V,lerp,out,dumbbell,along} from '../kit.js';
import {pose,dir,fk,preacher,PRE,preLeg,onThigh,vOff,redSide} from './_e_arms.js';
const pb=preacher(),db=dumbbell();redSide(1);
start({primary:'biceps',secondary:[],cam:[25,13,21],cam2:[-14,13,31],setup:{cam:[25,13,21]},fault:{red:['shoulders','elbows'],cam:[33,9,9]},rects:pb.rects,update(r,m){const b=m.bad,q=1-m.set,
 go=(b,q)=>{const o=vOff(Math.max(b,q),b);pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,...o,clav:{L:o.clav||PRE.clav,R:{e:0,p:4}},leg:preLeg,thumb:{R:0},arm:(S,s)=>s<0?onThigh(S,s,.8,{x:1.95,y:5.35}):fk(S,s,{u:dir(s,PRE.A+34*b+30*q,-.02),fa:dir(s,PRE.A+lerp(13,126,r)+12*b+30*q,.09),g:4})})};
 go(0,0);pb.fit(out.L);if(b||q)go(b,q);along(db,out.L.G,out.L.k)}});
