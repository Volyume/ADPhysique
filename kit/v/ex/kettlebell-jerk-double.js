import * as F from './_k_ballistic.js';
const {press,lower,Bw,sortK,kb,ST,DIP,RACK,OVER,faultSeq,rackS}=F;
const rk={...ST,dn:1,LR:RACK},A=o=>({L:o}),R=o=>({R:o});
const rep=t=>[[t,rk],[t+.32,{...DIP,LR:RACK}],[t+.5,{sh:3,th:4,pt:1,heel:14,hy:.22}],[t+.74,{...DIP,sh:20,th:30,heel:0,hy:0}],...press(t+.42,t+.76,Bw),[t+.9,{...DIP,sh:20,th:30}],[t+1.25,{...ST}],[t+1.5,ST],...lower(t+1.5,t+2.05,Bw),[t+2.05,{sh:5,th:8,pt:1}],[t+2.25,rk]];
const late={...OVER,a:128,e:.56,x:1.95,ce:4};
kb({primary:'front_delts',secondary:['triceps','quads','glutes'],sides:'LR',cam:[17,5,34],x:1.5,cam2:[-28,6,20],setup:{cam:[-24,5,28]},fault:{red:['shoulders','elbows'],cam:[4,4,36],phase:faultSeq([[.1,.86,1.1,0,1],[.86,1.0,1.5,1,1],[1.0,1.35,1.0,1,0],[1.35,2.35,1.2]])},S:rackS(1),K:sortK([[0,{...rk,heel:0,hy:0}]],rep(.1),rep(2.4),[[4.7,rk]]),
 KB:sortK([[0,{...rk,heel:0,hy:0,side:0,hx:0}]],[[.1,rk],[.42,{...DIP,LR:RACK}],[.6,{sh:3,th:4,pt:1,heel:14,hy:.22}],[.84,{...DIP,sh:20,th:30,heel:0,hy:0,side:-9,hx:.3}],...press(.52,.86,A),[.52,R(RACK)],[.86,R(late)],[1.0,R(late)],[1.35,R(OVER)],[1.0,{...DIP,sh:20,th:30,side:-9,hx:.3}],[1.35,{...ST,side:0,hx:0}],[1.6,ST],...lower(1.6,2.15,Bw),[2.15,{sh:5,th:8,pt:1}],[2.35,rk]],rep(2.4),[[4.7,rk]])});
