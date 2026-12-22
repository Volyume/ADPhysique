import {start,V,lerp,out,dumbbell,along} from '../kit.js';
import {pose,dir,fk,preacher,PRE,preLeg,onThigh} from './_e_arms.js';
const pb=preacher(),db=dumbbell();
start({primary:'biceps',secondary:[],cam:[25,13,21],rects:pb.rects,update(r){
 pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,clav:{L:PRE.clav,R:{e:0,p:4}},leg:preLeg,thumb:{R:0},arm:(S,s)=>s<0?onThigh(S,s,.8,{x:1.95,y:5.35}):fk(S,s,{u:dir(s,PRE.A,-.02),fa:dir(s,PRE.A+lerp(13,126,r),.09),g:4})});
 pb.fit(out.L);along(db,out.L.G,out.L.k)}});
