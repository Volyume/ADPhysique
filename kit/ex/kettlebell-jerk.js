import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB}=F;
const rk={...ST,dn:1,L:RACK,R:FREE(4)};
const rep=t=>[[t,rk],[t+.32,{...DIP,L:RACK}],[t+.5,{sh:3,th:4,pt:1,heel:14,hy:.22}],[t+.72,{...DIP,sh:19,th:28,heel:0,hy:0}],...press(t+.42,t+.74,Lw),[t+.86,{...DIP,sh:19,th:28}],[t+1.2,{...ST}],[t+1.45,ST],...lower(t+1.45,t+2.0,Lw),[t+2.0,{sh:5,th:8,pt:1}],[t+2.22,rk]];
kb({primary:'front_delts',secondary:['triceps','quads'],cam:[-15,5,33],x:1.35,vt:[0,.9,1.4],K:sortK([[0,{...rk,heel:0,hy:0}]],rep(.1),rep(2.4),[[4.7,rk]])});
