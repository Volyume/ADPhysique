import {leanFly,trxFrame,handles,midFault} from './_wH.js';
const f=trxFrame({AZ:5.2,PZ:12}),h=handles(f.T);
leanFly({T:f.T,len:13.6,rects:f.rects,fault:{red:['elbows','triceps'],phase:midFault(.3),cam:[31,10,17]}},()=>h());
