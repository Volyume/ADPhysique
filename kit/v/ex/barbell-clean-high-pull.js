import {floorPull,barbell,TALL,sortK,faultSeq} from './_wG2.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.3]],half:10,grip:6.5});
const F={sh:15,th:82,pt:57,by:0,bz:1.0,fl:1,heel:0,p:[.3,0,-1],ce:-3,cp:4};
const rep=t=>[[t,F],[t+.12,F],[t+.55,{sh:3,th:44,pt:52,bz:1.02,fl:0}],[t+.78,{sh:12,th:24,pt:20,bz:1.12,by:0,p:[.5,0,-1],ce:-3,heel:0}],[t+.95,{sh:0,th:-1,pt:-5,heel:20,bz:1.28,by:0,ce:12,p:[.9,.2,-.6]}],[t+1.12,{sh:0,th:-1,pt:-4,heel:22,bz:1.42,by:12.0,ce:13,p:[1,.55,-.25]}],[t+1.22,{sh:0,th:0,pt:-3,heel:16,bz:1.45,by:12.05,ce:12,p:[1,.55,-.25]}],[t+1.5,{sh:4,th:9,pt:5,heel:0,bz:1.38,by:9.6,ce:0,p:[.8,.2,-.6]}],[t+1.66,{sh:8,th:20,pt:18,bz:1.25,by:0,ce:-3,p:[.4,0,-1]}],[t+1.9,{sh:4,th:46,pt:52,bz:1.05,by:0}],[t+2.22,F]];
const K=sortK(rep(.02),rep(2.42),[[4.7,F]]);
// mistake: the elbows bend and the arms heave the bar while the hips are still folded
const E_=[[0,F],[.14,F],[.40,{sh:12,th:66,pt:56,by:0,bz:1.15,fl:0,ce:4,p:[.8,.3,-1]}],[.62,{sh:6,th:46,pt:50,by:6.6,bz:1.35,ce:10,p:[1,.5,-.8]}],[.85,{sh:8,th:36,pt:40,by:8.1,bz:1.45,ce:10,p:[1,.5,-.7]}],[1.2,{sh:4,th:18,pt:20,by:9.4,bz:1.45,ce:10,p:[1,.5,-.5]}],[1.6,{sh:8,th:30,pt:36,by:0,bz:1.2,ce:-2,p:[.5,0,-1]}],[1.9,{sh:4,th:46,pt:52,bz:1.05,by:0}],[2.24,F],[4.7,F]];
floorPull({bar,gx:2.55,primary:'back',secondary:['traps','biceps'],cam:[28,8,-22],cam2:[-27,7,21],setup:{cam:[30,8,15]},vt:[0,.95,1.15],times:[0,.4,.75,1,1.15,1.5,2.0],fault:{red:['biceps','elbows'],cam:[32,8,-11],phase:faultSeq([[0,.62,.9,0,1],[.62,.86,1.5,1,1],[.86,2.24,1.5,1,0],[2.42,4.7,2.5]])},K,KB:E_,S:{...TALL,by:0}});
