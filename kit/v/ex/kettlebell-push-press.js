import {redArm} from './_vf.js';redArm(1);
import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB,faultSeq,standS,rackS,cleanWide,DIP:DIP_}=F;
const rk={...ST,dn:1,L:RACK,R:FREE(4)};
const rep=t=>[[t,rk],[t+.35,{...DIP,L:RACK}],[t+.55,{sh:3,th:4,pt:1,heel:10,hy:.15,L:{}}],[t+.78,{...ST,heel:0,hy:0}],...press(t+.44,t+.98,Lw),[t+1.3,{...ST}],...lower(t+1.3,t+1.95,Lw),[t+1.95,{sh:4,th:6,pt:1}],[t+2.2,rk]];
kb({primary:'front_delts',secondary:['triceps','quads'],cam:[-15,5,33],x:1.35,vt:[0,.45,1.15],cam2:[29,6,17],setup:{cam:[-15,5,33]},fault:{red:['shoulders','elbows'],cam:[31,5,14],phase:faultSeq([[0,.2,.35,0,1],[.2,.8,1.5,1,1],[.8,.85,.5,1,1],[.85,1.4,.8,1,0],[1.4,4.7,2.9]])},S:rackS(),K:sortK([[0,{...rk,heel:0,hy:0}]],rep(.1),rep(2.4),[[4.7,rk]]),KB:sortK([[0,{...rk,heel:0,hy:0}]],[[.1,rk],[.35,DIP],...press(.2,.72,Lw),[.85,{...DIP}],[1.2,ST],...lower(1.4,2.05,Lw),[2.05,{sh:4,th:6,pt:1}],[2.3,rk]],rep(2.4),[[4.7,rk]])});
