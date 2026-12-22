import {skull,onBench,dumbbell,along,out,redSide,V} from './_wL.js';
import {onBelly} from './_wH.js';
redSide(1);const db=dumbbell({r:.66,w:.72});
skull({b:onBench(0),g:90,gx:null,f:[187,299],mis:'drift',other:onBelly,hold:{x:2.0,f:2.1,k:V(0,1,0)},cam:[29,10,14],cam2:[25,14,-22],setup:{cam:[29,12,16]},fault:{red:['shoulders','elbows'],cam:[34,7,4]}},()=>along(db,out.L.G,out.L.k));
