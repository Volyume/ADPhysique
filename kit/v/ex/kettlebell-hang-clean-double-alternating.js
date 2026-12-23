import * as F from './_k_ballistic.js';
const {redArm,kb,ST,HANG,RACK,PULL,TURN,FREE,faultSeq,sortK,flat}=F;
// both bells hang at the knees; one is cleaned while the other hangs, then they swap. mistake: the bell swings out wide on a long arm
const HB={sh:9,th:52,pt:60},lo={a:-1,e:.985,x:1.15,k:[-1,0,-.15],p:[.6,-.1,-1],c:1,phi:0,fl:0,ce:-2},hang={a:2,e:.985,x:1.75,k:[-1,0,-.25],p:[.5,0,-1],c:1,phi:0,ce:-2};
const up=(t,w,o,wide)=>[[t,{...HB,dn:0,[w]:lo,[o]:lo}],[t+.34,{sh:3,th:14,pt:20,dn:.15,[w]:wide?{a:42,e:.985,x:2.1,k:[-1,0,-.1],p:[.7,0,-1],phi:0}:{a:9,e:.95,x:1.45,k:[-1,0,-.1],p:[.7,0,-1],phi:0},[o]:{...hang,x:1.5}}],[t+.50,{...ST,pt:wide?-5:0,dn:wide?.1:.75,[w]:wide?{a:76,e:.97,x:2.3,k:[-1,0,-.1],p:[.7,-.2,-1],phi:0}:{...PULL,x:2.05},[o]:hang}],[t+.66,{sh:5,th:9,pt:wide?-6:1,dn:.9,[w]:wide?{a:94,e:.72,x:1.9,k:[-.8,.2,-.6],p:[.5,-.8,-.5],phi:45}:{...TURN},[o]:hang}],[t+.80,{sh:9,th:17,pt:2,dn:1,[w]:RACK,[o]:hang}],[t+1.0,{...ST,dn:1,[w]:RACK,[o]:hang}],[t+1.22,{...ST,dn:1,[w]:RACK,[o]:hang}]];
const dn=(t,w,o)=>[[t+.18,{sh:2,th:5,pt:3,dn:.9,[w]:{...TURN},[o]:hang}],[t+.34,{sh:4,th:18,pt:20,dn:.75,[w]:{...PULL,a:30,e:.7,x:2.05},[o]:{...hang,x:1.6}}],[t+.50,{sh:6,th:36,pt:42,dn:.15,[w]:{a:8,e:.96,x:1.4,k:[-1,0,-.1],p:[.7,0,-1],phi:0},[o]:{...lo,x:1.3}}]];
const K=w=>sortK([[0,{...HB,dn:0,L:lo,R:lo}]],up(.12,'L','R',w),dn(1.34,'L','R'),up(2.14,'R','L',0),dn(3.36,'R','L'),[[4.2,{...HB,dn:0,L:lo,R:lo}],[4.7,{...HB,dn:0,L:lo,R:lo}]]);
redArm(1);
kb({primary:'traps',secondary:['back','glutes','forearms'],sides:'LR',x:2.45,yaw:20,cam:[28,9,-22],cam2:[14,7,33],setup:{cam:[28,8,18]},vt:[0,.62,1.1],times:[0,.46,.62,.78,1.1,2.14,2.5,2.64,2.95,3.3],fault:{red:['wrists','elbows'],cam:[25,6,24],phase:faultSeq([[0,.50,.9,0,1],[.50,.60,.5,1,1],[.60,.92,.5,1,1],[.92,1.12,1.1,1,1],[1.12,1.34,.6,1,0],[1.34,4.7,3.6]])},
 S:{...ST,dn:1,LR:{...hang,x:2.5,k:[-.8,0,-.6]}},K:K(0),KB:K(1)});
