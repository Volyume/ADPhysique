import {muscleUp,MU,muKeys,muStall,muFault,muSetup,rod,chrome,steel,add,box,V} from './_wG2.js';
import {pullstation} from './_wG.js';
const y=20.2,rects=pullstation({y,x:5.9}),GX=2.6;
muscleUp({y,gx:GX,K:muKeys(),KB:muStall(),S:{...MU.hang,th:46,kn:78,nk:-14,hd:-12,ce:18},primary:'back',secondary:['chest','triceps','biceps'],cam:[29,3,-20],cam2:[29,4,19],setup:{cam:[33,3,8]},vt:[0,.9,2.1],times:[0,.4,.86,1.24,2.1,2.7],rects,fault:{red:['elbows','shoulders'],cam:[28,3,-20],phase:muFault}});
