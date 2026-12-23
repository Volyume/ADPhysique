import {oly,sortK,faultSeq,FLOOR,TALL,firstPull,cleanFly,rackDown,toFloor,QSQ,STD,RACKP} from './_wN4.js';
import {barbell} from './_wN.js';
// floor to the front shoulders, caught in a quarter squat. mistake: caught standing bolt upright, the arms have to hold the bar
const bar=barbell({plates:[[2.25,.42],[2.25,.3]],half:10,grip:6.5}),STIFF={sh:-2,th:-3,pt:-11,sp:-8,heel:0,hy:0},B={...STIFF,...RACKP,p:[1.0,-.45,.75],u:-.04,z:1.62,ce:11};
oly({bar,secondary:['quads','glutes','back'],cam:[28,8,-22],cam2:[-25,7,24],setup:{cam:[30,8,15]},vt:[0,.8,1.3],times:[0,.45,.8,.98,1.1,1.3,1.8,2.9,3.4],
 fault:{red:['elbows','wrists'],cam:[27,6,22],phase:faultSeq([[0,.8,.9,0,.4],[.8,1.28,.7,.4,1],[1.28,1.38,1.5,1,1],[1.38,1.85,.9,1,0],[2.35,4.7,2.2]])},
 K:sortK(firstPull(.1),cleanFly(.8),[[2.3,{...STD,...RACKP}]],rackDown(2.35),toFloor(3.15),[[4.7,FLOOR]]),
 KB:sortK(firstPull(.1),[[1.26,B],[1.38,B]],cleanFly(.8,STIFF),[[2.3,{...STD,...RACKP}]],rackDown(2.35),toFloor(3.15),[[4.7,FLOOR]]).filter((k,i,a)=>i===0||k[0]-a[i-1][0]>1e-4),S:TALL});
