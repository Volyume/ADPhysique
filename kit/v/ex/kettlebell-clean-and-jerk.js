import * as F from './_k_ballistic.js';
const {FL,cleanUp,cleanDown,press,lower,Lw,sortK,kb,ST,DIP,RACK,OVER,FREE,faultSeq,standS,redArm}=F;redArm(1);
const f=FL(),head=[[0,{...f,heel:0,hy:0,sp:0}],[.12,f],[.34,{L:{fl:0}}],...cleanUp(.12,Lw,.8),[1.1,{R:FREE(5)}]],tail=[...lower(2.75,3.3,Lw),[2.75,ST],[3.28,{sh:4,th:7,pt:1}],[3.45,ST],...cleanDown(3.55,Lw,.8),[4.2,{L:{fl:0}}],[4.58,f],[4.7,f]];
kb({primary:'front_delts',secondary:['glutes','traps','quads'],cam:[-16,6,32],cam2:[29,7,18],setup:{cam:[29,7,17]},fault:{red:['shoulders','triceps'],cam:[31,5,14],phase:faultSeq([[.12,1.1,1.2],[1.1,1.3,.5,0,1],[1.3,2.3,2.0,1,1],[2.3,2.35,.5,1,0],[2.75,3.4,.7],[1.2,2.3,1.5],[2.7,3.4,.8]])},S:standS(),stay:1,
 K:sortK(head,[[1.3,{...ST,L:RACK}],[1.6,{...DIP,L:RACK}],[1.78,{sh:3,th:4,pt:1,heel:14,hy:.22}],[2.0,{...DIP,sh:20,th:29,heel:0,hy:0}],...press(1.7,2.02,Lw),[2.12,{...DIP,sh:20,th:29}],[2.45,ST]],tail),
 KB:sortK(head,[[1.2,{...ST,L:RACK}],[1.45,{...ST,pt:-3}],[1.8,{...ST,sh:2,th:-2,pt:-7,sp:-6}],...press(1.3,2.3,Lw),[2.3,{...ST,pt:-3,sp:-2}],[2.5,{...ST,sp:0}]],tail)});
