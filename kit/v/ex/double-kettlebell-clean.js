import * as F from './_k_ballistic.js';
const {FL,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB,faultSeq,standS,rackS,cleanWide,DIP:DIP_}=F;
const f=FL({dbl:1,h:2.41});
kb({primary:'back',secondary:['glutes','front_delts'],cam:CAMB,sides:'LR',x:2.6,yaw:20,vt:[0,.65,1.1],cam2:[-29,8,18],setup:{cam:[29,7,17]},fault:{red:['wrists','elbows'],cam:[31,6,12],phase:faultSeq([[0,.35,.5,0,1],[.35,1.0,1.4,1,1],[1.0,1.4,.7,1,0],[1.4,4.7,3]])},S:{...F.ST,dn:1,LR:{...FREE(6),bz:1.0}},stay:1,K:sortK([[0,f],[.1,f],[.32,{LR:{fl:0}}]],cleanUp(.1,Bw,.8,1.95),cleanDown(1.4,Bw,.75,1.95),[[1.9,{LR:{fl:0}}],[2.2,f],[2.5,f],[2.72,{LR:{fl:0}}]],cleanUp(2.5,Bw,.8,1.95),cleanDown(3.8,Bw,.75,1.95),
 [[4.27,{LR:{fl:0}}],[4.6,f],[4.7,f]]),KB:sortK([[0,f],[.1,f],[.32,{LR:{fl:0}}]],cleanWide(.1,Bw,.8,1.95),cleanDown(1.4,Bw,.75,1.95),[[1.9,{LR:{fl:0}}],[2.2,f],[2.5,f],[2.72,{LR:{fl:0}}]],cleanUp(2.5,Bw,.8,1.95),cleanDown(3.8,Bw,.75,1.95),
 [[4.27,{LR:{fl:0}}],[4.6,f],[4.7,f]])});
