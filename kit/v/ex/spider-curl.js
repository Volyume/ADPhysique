import {start,V,lerp,barbell} from '../kit.js';
import {pose,dir,fk,holdBar} from './_e_arms.js';
import {incline,toes} from './_b_pull.js';
const I=incline({a:46,y:7.2,hi:4.6}),bar=barbell({plates:[[1.45,.38]],half:7.6,grip:5.0});
start({primary:'biceps',secondary:[],cam:[25,6,25],cam2:[-8,9,33],setup:{cam:[25,6,25]},fault:{red:['shoulders','front_delts'],cam:[32,6,12]},rects:I.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:I.H,pitch:I.p-12*q,spine:-14*q-20*b,neck:-10-6*q,head:-8,clav:{e:2+8*b,p:8+20*b},leg:toes(1.4,-5.0),arm:(S,s)=>fk(S,s,{u:dir(s,2+42*b,.06),fa:dir(s,lerp(12,138,r)+18*b,0),gx:2.2})});
 holdBar(bar)}});
