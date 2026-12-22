import {flyX,onBench,legsBench,V,D} from './_wH.js';
const b=onBench(32);
// free hand holds the side of the bench
const brace=(S,s,j)=>({G:V(-1.62,5.55-.3*j,-2.75+.7*j),f:V(.12,-.92,-.28),k:V(0,-.30,1),pole:V(-1,.1,.1),curl:.62});
flyX({b,inc:32,up:24,one:true,other:brace,sec:['front_delts'],leg:legsBench(3.3),cam:[20,17,26],cam2:[-22,15,25],fault:{red:['elbows','biceps']}});
