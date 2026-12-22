import * as F from './_k_ballistic.js';
const {FL,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB}=F;
const f=FL();
kb({primary:'back',secondary:['glutes','front_delts'],cam:CAMB,vt:[0,.65,1.1],K:sortK([[0,f],[.1,f],[.32,{L:{fl:0}}]],cleanUp(.1,Lw),[[1.35,{R:FREE(5)}]],cleanDown(1.5,Lw),[preB(2.3),backL(2.3)],cleanUp(2.3,Lw,.9,1.75,1),[[3.4,{R:FREE(5)}]],cleanDown(3.55,Lw),
 [[4.05,{L:{fl:0}}],[4.38,f],[4.7,f]])});
