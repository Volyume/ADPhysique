import {start,V,lerp,barbell} from '../kit.js';
import {pose,dir,fk,holdBar} from './_e_arms.js';
import {incline,toes} from './_b_pull.js';
const I=incline({a:46,y:7.2,hi:4.6}),bar=barbell({plates:[[1.45,.38]],half:7.6,grip:5.0});
start({primary:'biceps',secondary:[],cam:[25,6,25],rects:I.rects,update(r){
 pose({pelvis:I.H,pitch:I.p,neck:-10,head:-8,clav:{e:2,p:8},leg:toes(1.4,-5.0),arm:(S,s)=>fk(S,s,{u:dir(s,2,.06),fa:dir(s,lerp(12,138,r),0),gx:2.2})});
 holdBar(bar)}});
