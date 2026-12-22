import {start,hingeK,barbell} from './_wK.js';
const bar=barbell({plates:[[2.25,.42]],half:9.8,grip:6.7});
start({primary:'hamstrings',secondary:['glutes','back'],first:'lower',cam:[27,8,-22],cam2:[-25,7,23],setup:{cam:[25,7,23]},fault:{red:['upper_back','shoulders'],cam:[27,12,-21]},update(r,m){bar.position.copy(hingeK(r,{th:[2,34],sh:[1,4],pt:[0,71],gx:4.7,x:1.3,m,round:32,keep:.94,prot:17}))}});
