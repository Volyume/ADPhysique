import {oly,sortK,faultSeq,TALL,SH,snFly,snBack,snBar,G} from './_wN5.js';
// from mid thigh to overhead in one motion. mistake: the bar drifts forward and is caught in front
const rep=(t,f=0)=>[[t,SH],[t+.1,SH],[t+.26,{sh:13,th:30,pt:29,bz:1.12,by:0}],...snFly(t+.28,undefined,f),[t+1.55,{}],...snBack(t+1.58),[t+2.33,SH]].filter(k=>Object.keys(k[1]).length);
oly({...G,bar:snBar(),floor:false,secondary:['back','quads','front_delts'],cam:[28,7,-22],cam2:[-24,6,26],setup:{cam:[28,7,18]},vt:[0,.5,.85],times:[0,.28,.45,.58,.82,1.5,2],
 fault:{red:['shoulders','lower_back'],cam:[31,6,-15],phase:faultSeq([[0,.82,1.1,0,1],[.82,.97,1.6,1,1],[.97,1.42,.9,1,0],[1.42,2.34,1.0],[2.36,4.7,2.6]])},K:sortK(rep(.01),rep(2.36),[[4.7,SH]]),KB:sortK(rep(.01,1),[[4.7,SH]]),S:{...TALL,bz:1.24}});
