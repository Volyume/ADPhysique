import {redArm} from './_vf.js';redArm(1);
import * as F from './_k_ballistic.js';
const {FL,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB,faultSeq,standS,rackS,cleanWide,DIP:DIP_}=F;
const f=FL();
kb({primary:'back',secondary:['glutes','front_delts'],cam:CAMB,vt:[0,.65,1.1],cam2:[-29,8,18],setup:{cam:[29,7,17]},fault:{red:['wrists','elbows'],cam:[33,6,3],phase:faultSeq([[0,.35,.5,0,1],[.35,1.0,1.4,1,1],[1.0,1.5,.8,1,0],[1.5,4.7,3]])},S:standS(),stay:1,K:sortK([[0,f],[.1,f],[.32,{L:{fl:0}}]],cleanUp(.1,Lw),[[1.35,{R:FREE(5)}]],cleanDown(1.5,Lw),[preB(2.3),backL(2.3)],cleanUp(2.3,Lw,.9,1.75,1),[[3.4,{R:FREE(5)}]],cleanDown(3.55,Lw),
 [[4.05,{L:{fl:0}}],[4.38,f],[4.7,f]]),KB:sortK([[0,f],[.1,f],[.32,{L:{fl:0}}]],cleanWide(.1,Lw),[[1.35,{R:FREE(5)}]],cleanDown(1.5,Lw),[preB(2.3),backL(2.3)],cleanUp(2.3,Lw,.9,1.75,1),[[3.4,{R:FREE(5)}]],cleanDown(3.55,Lw),
 [[4.05,{L:{fl:0}}],[4.38,f],[4.7,f]])});
