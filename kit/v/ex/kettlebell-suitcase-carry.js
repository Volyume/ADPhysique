import {keepAmber} from './_vf.js';keepAmber({13:.95});
import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB,pressSet,cleanSet,upSet,mix,flat}=F;
carry({primary:'abs',secondary:['traps','forearms'],cam:[22,5,30],cam2:[-22,7,-28],setup:{cam:[29,6,17]},fault:{red:['abs','lower_back'],cam:[4,5,36]},setupPose:(q,p)=>({...p,sh:p.sh+19*q,th:p.th+79*q,pt:p.pt+50*q,nk:-6*q,hd:-6*q}),bad:{side:-26,hx:.2,L:{x:4.5},R:{x:2.1}},arms:{L:SIDE,R:FREE(3,3.0)},bells:[{s:1,hang:1}]});
