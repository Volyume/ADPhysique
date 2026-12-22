import {leanFly,trxFrame,ring,out,V,midFault} from './_wH.js';
const f=trxFrame({AZ:5.2,PZ:12}),R=[ring(),ring()];
leanFly({T:f.T,len:13.6,sh:[6.8,9.4],rects:f.rects,cam:[30,6,22],cam2:[-27,9,20],setup:{cam:[-27,9,20]},fault:{red:['elbows','triceps'],phase:midFault(.3),cam:[31,10,17]}},()=>['L','R'].forEach((k,i)=>R[i].put(out[k].G,out[k].k,f.T(i?-1:1))));
