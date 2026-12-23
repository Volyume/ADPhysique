import {lerp,ss,V,redSide} from './_wM.js';
import {start,poseN,sideBench,sideLegs,sideArms,SIDE} from './_wMneck.js';
redSide(1);const rects=sideBench();
start({cam:[-7,7,33],cam2:[-27,13,14],setup:{cam:[-7,7,33]},fault:{red:['shoulders','traps'],cam:[-16,9,28]},rects,update(r,m){const b=m.bad,q=1-m.set;
 const P={...SIDE,spine:6,clav:{L:{e:-4+34*b,p:4},R:{e:2,p:26}},arm:sideArms(0,b),leg:sideLegs},N={tilt:lerp(lerp(-30,32,r)-14*b*r,2,q),nod:4};poseN(P,N);poseN(P,N)}});
