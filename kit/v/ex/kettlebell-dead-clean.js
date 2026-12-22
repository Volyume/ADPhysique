import {redArm} from './_vf.js';redArm(1);
import * as F from './_k_ballistic.js';
const {FL,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB,faultSeq,standS,rackS,cleanWide,DIP:DIP_}=F;
const f=FL();
kb({primary:'back',secondary:['glutes','front_delts'],cam:CAMB,vt:[0,.65,1.1],cam2:[-29,8,18],setup:{cam:[29,7,17]},fault:{red:['lower_back','shoulders'],cam:[33,6,3],phase:faultSeq([[0,1.4,1.3],[1.4,1.9,.5,0,1],[1.9,2.35,.7,1,1],[2.35,2.351,.6,1,1],[2.351,2.352,.9,1,0],[2.352,4.7,2.5]])},S:standS(),stay:1,K:sortK([[0,f],[.1,f],[.32,{L:{fl:0}}]],cleanUp(.1,Lw),[[1.1,{R:FREE(5)}]],cleanDown(1.4,Lw),[[1.9,{L:{fl:0}}],[2.2,f],[2.55,f],[2.77,{L:{fl:0}}]],cleanUp(2.55,Lw),[[3.55,{R:FREE(5)}]],cleanDown(3.85,Lw,.7),
 [[4.3,{L:{fl:0}}],[4.62,f],[4.7,f]]),KB:sortK([[0,f],[.1,f],[.32,{L:{fl:0}}]],cleanUp(.1,Lw),[[1.1,{R:FREE(5)}]],cleanDown(1.4,Lw),[[1.9,{L:{fl:0}}],[2.2,{...HIKE,dn:0,L:{a:-38,e:.985,x:.28,k:[-1,0,0],p:[.6,-.1,-1],c:1,phi:0,fl:0,ce:0},R:FREE(-30,3)}],[2.55,{...HIKE,dn:0,L:{a:-38,fl:0},R:FREE(-30,3)}],[2.77,{L:{fl:0}}]],cleanUp(2.55,Lw),[[3.55,{R:FREE(5)}]],cleanDown(3.85,Lw,.7),
 [[4.3,{L:{fl:0}}],[4.62,f],[4.7,f]])});
