import {redArm} from './_vf.js';redArm(1);
import * as F from './_k_ballistic.js';
const {FL,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB,faultSeq,standS,rackS,cleanWide,DIP:DIP_}=F;
const h={...HANG,dn:0,L:{a:2,e:.985,x:.8,k:[-1,0,0],p:[.6,-.1,-1],c:1,phi:0,fl:0,ce:0},R:FREE(-2)};
kb({primary:'back',secondary:['glutes','front_delts'],cam:CAMB,vt:[0,.6,1.1],cam2:[-29,8,18],setup:{cam:[29,7,17]},fault:{red:['wrists','elbows'],cam:[33,6,3],phase:faultSeq([[0,.37,.5,0,1],[.37,1.02,1.4,1,1],[1.02,1.4,.7,1,0],[1.4,4.7,3]])},S:{...ST,dn:.9,L:{a:20,x:.8},R:FREE(6)},K:sortK([[0,h],[.12,h]],cleanUp(.12,Lw),[[1.1,{R:FREE(5)}]],cleanDown(1.4,Lw),[[2.2,h],[2.45,h]],cleanUp(2.45,Lw),[[3.45,{R:FREE(5)}]],cleanDown(3.75,Lw),[[4.55,h],[4.7,h]]),KB:sortK([[0,h],[.12,h]],cleanWide(.12,Lw),[[1.1,{R:FREE(5)}]],cleanDown(1.4,Lw),[[2.2,h],[2.45,h]],cleanUp(2.45,Lw),[[3.45,{R:FREE(5)}]],cleanDown(3.75,Lw),[[4.55,h],[4.7,h]])});
