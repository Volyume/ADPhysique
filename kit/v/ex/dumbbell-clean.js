import {dbClean,DH,ST,faultSeq} from './_wN6.js';
// from a deep hinge, weights beside the shins. mistake: a curl with a still body, no hip drive
const H={...DH,sh:13,th:72,pt:58};
dbClean({H,CB:{...ST,pt:-7,sp:-6},cam:[29,8,-21],cam2:[-25,7,25],setup:{cam:[29,7,18]},fault:{red:['elbows','biceps'],cam:[29,6,19],phase:faultSeq([[0,.60,1.1,0,1],[.60,.72,.9,1,1],[.72,.96,.8,1,1],[.96,1.35,.7,1,0],[2.4,4.7,2.6]])},
 mid:t=>[[t+.46,{sh:3,th:20,pt:24,heel:0,sp:0,LR:{a:12,e:.95,x:2.9,k:[-.1,.2,1],p:[.3,-.3,-1],ce:0}}],[t+.58,{sh:2,th:10,pt:8,heel:0,sp:-2,LR:{a:38,e:.80,x:2.85,k:[-.1,.8,.8],p:[.25,-1,-.5],ce:2}}],[t+.70,{...ST,pt:-7,heel:0,sp:-6,LR:{a:62,e:.60,x:2.6,k:[-.1,1,-.1],p:[.25,-1,-.2],ce:3}}]].map(([a,o])=>[a,o])});
