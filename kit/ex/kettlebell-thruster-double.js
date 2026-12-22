import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB}=F;
const rk={...ST,dn:1,LR:RACK},sq={sh:25,th:86,pt:20};
const rep=t=>[[t,rk],[t+.92,sq],[t+1.0,sq],[t+1.42,{...ST}],...press(t+1.25,t+1.68,Bw),[t+1.82,{...ST}],...lower(t+1.8,t+2.2,Bw),[t+2.24,rk]];
kb({sides:'LR',primary:'quads',secondary:['front_delts','glutes'],cam:[24,6,27],x:1.8,yaw:22,vt:[0,1.05,1.85],K:sortK([[0,rk]],rep(.08),rep(2.38),[[4.7,rk]])});
