import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB}=F;
const rk={...ST,dn:1,L:RACK,R:FREE(4)};
const rep=t=>[[t,rk],[t+.35,{...DIP,L:RACK}],[t+.55,{sh:3,th:4,pt:1,heel:10,hy:.15,L:{}}],[t+.78,{...ST,heel:0,hy:0}],...press(t+.44,t+.98,Lw),[t+1.3,{...ST}],...lower(t+1.3,t+1.95,Lw),[t+1.95,{sh:4,th:6,pt:1}],[t+2.2,rk]];
kb({primary:'front_delts',secondary:['triceps','quads'],cam:[-15,5,33],x:1.35,vt:[0,.45,1.15],K:sortK([[0,{...rk,heel:0,hy:0}]],rep(.1),rep(2.4),[[4.7,rk]])});
