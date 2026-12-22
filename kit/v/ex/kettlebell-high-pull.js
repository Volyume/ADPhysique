import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB}=F;
const h={...HANG,dn:.4,L:{a:0,e:.985,x:.5,k:[-1,0,0],p:[.7,-.1,-1],c:1,phi:0,fl:0,ce:0},R:FREE(-2)};
const top={a:78,e:.42,x:1.75,k:[-1,0,-.1],p:[1,.22,-.35],ce:8};
const rep=t=>[[t,h],[t+.12,h],[t+.42,{sh:3,th:10,pt:14,dn:.5,L:{a:12,e:.95,x:1.15,p:[.9,.1,-.8]}}],[t+.62,{...ST,dn:.85,L:{a:33,e:.6,x:1.65,p:[1,.4,-.5],ce:5}}],[t+.85,{...ST,dn:1,R:FREE(5),L:top}],[t+1.0,{...ST,dn:1,L:top}],[t+1.3,{sh:2,th:5,pt:4,dn:.85,L:{a:33,e:.68,x:1.6,p:[1,.3,-.6],ce:3}}],[t+1.55,{sh:4,th:18,pt:22,dn:.5,L:{a:12,e:.95,x:1.1,p:[.9,.1,-.8]}}],[t+1.95,h]];
kb({primary:'back',secondary:['side_delts','traps'],cam:CAMB,vt:[0,.6,.95],K:sortK(rep(.05),rep(2.4),[[4.7,h]])});
