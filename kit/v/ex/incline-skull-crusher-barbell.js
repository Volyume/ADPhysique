import {skull,skullBar,onBench,legsBench,holdBar} from './_wL.js';
const bar=skullBar();
skull({b:onBench(30),inc:30,up:30,u:186,f:[194,306],mis:'drift',leg:legsBench(3.3),cam:[30,9,13],cam2:[-28,11,17],setup:{cam:[-28,11,17]},fault:{red:['shoulders'],cam:[34,7,4]}},()=>holdBar(bar));
