import {oly,sortK,faultSeq,TALL,SFLOOR,firstPull,toFloor,snFly,snBack,snBar,G,FULL} from './_wN5.js';
// from the floor to overhead, caught high. mistake: caught deep in a full squat
const all=C=>sortK(firstPull(.08,SFLOOR),snFly(.78,C),snBack(2.35),toFloor(3.35,SFLOOR),[[4.7,SFLOOR]]);
oly({...G,bar:snBar(),secondary:['back','quads','front_delts'],cam:[28,8,-22],cam2:[-25,6,25],setup:{cam:[29,8,17]},vt:[0,.8,1.35],times:[0,.45,.78,.96,1.08,1.35,1.9,2.6,3.1,3.5],
 fault:{red:['knees','hips'],cam:[31,6,10],phase:faultSeq([[0,1.31,1.3,0,1],[1.31,1.46,1.6,1,1],[1.46,1.92,.9,1,0],[2.3,4.7,2.2]])},K:all(),KB:all(FULL),S:{...TALL,p:[.4,0,-1]}});
