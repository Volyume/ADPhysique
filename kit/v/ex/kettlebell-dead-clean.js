import * as F from './_k_ballistic.js';
const {FL,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB}=F;
const f=FL();
kb({primary:'back',secondary:['glutes','front_delts'],cam:CAMB,vt:[0,.65,1.1],K:sortK([[0,f],[.1,f],[.32,{L:{fl:0}}]],cleanUp(.1,Lw),[[1.1,{R:FREE(5)}]],cleanDown(1.4,Lw),[[1.9,{L:{fl:0}}],[2.2,f],[2.55,f],[2.77,{L:{fl:0}}]],cleanUp(2.55,Lw),[[3.55,{R:FREE(5)}]],cleanDown(3.85,Lw,.7),
 [[4.3,{L:{fl:0}}],[4.62,f],[4.7,f]])});
