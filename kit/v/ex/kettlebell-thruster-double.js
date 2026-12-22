import {keepAmber} from './_vf.js';keepAmber({7:.4});
import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB,faultSeq,standS,rackS,cleanWide,DIP:DIP_}=F;
const rk={...ST,dn:1,LR:RACK},sq={sh:25,th:86,pt:20};
const rep=t=>[[t,rk],[t+.92,sq],[t+1.0,sq],[t+1.42,{...ST}],...press(t+1.25,t+1.68,Bw),[t+1.82,{...ST}],...lower(t+1.8,t+2.2,Bw),[t+2.24,rk]];
kb({sides:'LR',primary:'quads',secondary:['front_delts','glutes'],cam:[24,6,27],x:1.8,yaw:22,vt:[0,1.05,1.85],cam2:[-28,7,18],setup:{cam:[24,6,27]},fault:{red:['shoulders','front_delts'],cam:[29,5,18],phase:faultSeq([[0,1.04,1.4],[1.04,1.48,.6,0,1],[1.48,1.52,1.3,1,1],[1.52,1.85,.7,1,1],[1.85,1.9,.2,1,0],[1.9,4.7,2.6]])},S:{...rackS(1)},K:sortK([[0,rk]],rep(.08),rep(2.38),[[4.7,rk]]),KB:sortK([[0,rk]],[[.08,rk],[1.0,sq],[1.08,sq],[1.45,rk],...press(1.53,1.8,Bw),[1.9,ST],...lower(1.9,2.28,Bw),[2.32,rk]],rep(2.38),[[4.7,rk]])});
