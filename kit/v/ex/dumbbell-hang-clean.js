import {dbClean,DH,ST,faultSeq} from './_wN6.js';
// from mid thigh, small hinge. mistake: caught on straight stiff legs, weights high, leaning back
const H={...DH,sh:7,th:27,pt:33},HI={a:98,e:.44,x:2.5,k:[-.12,.1,-1],p:[.95,-.25,.8],ce:14};
dbClean({H,RB:{LR:HI},CB:{sh:-3,th:-4,pt:-10,sp:-8},cam:[-29,8,-21],cam2:[25,7,25],setup:{cam:[-29,7,18]},fault:{red:['shoulders','knees'],cam:[-29,6,17],phase:faultSeq([[0,.84,1.1,0,1],[.84,1.0,1.5,1,1],[1.0,1.37,.9,1,0],[2.4,4.7,2.6]])},
 mid:t=>[[t+.58,{...ST,pt:-5,heel:12,LR:{a:24,e:.62,x:2.95,k:[-.1,.35,1],p:[1,.4,-.8],ce:14}}],[t+.70,{sh:-2,th:-3,pt:-8,heel:3,LR:{a:66,e:.46,x:2.7,k:[-.1,1,.1],p:[.9,-.1,.1],ce:15}}]]});
