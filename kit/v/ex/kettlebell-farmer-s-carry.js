import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB,pressSet,cleanSet,upSet,mix,flat}=F;
carry({primary:'traps',secondary:['forearms','abs'],cam:[24,8,-27],cam2:[-25,6,26],setup:{cam:[29,6,17]},fault:{red:['shoulders','upper_back'],cam:[32,6,-8]},setupPose:(q,p)=>({...p,sh:p.sh+19*q,th:p.th+79*q,pt:p.pt+50*q,nk:-6*q,hd:-6*q}),bad:{sp:34,pt:4,nk:-8,LR:{cp:16,ce:-4,a:12,x:3.1}},arms:{LR:{...SIDE,ce:-2}},bells:[{s:1},{s:-1}].map(o=>({...o,hang:1}))});
