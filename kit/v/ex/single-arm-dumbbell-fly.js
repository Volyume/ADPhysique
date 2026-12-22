import {flyX,onBench,legsBench,onBelly} from './_wH.js';
// mistake: the trunk rolls with the weight instead of staying square
flyX({b:onBench(0),one:true,other:onBelly,leg:legsBench(2.7),mis:x=>({nb:1,twist:30*x,th:10*x}),cam:[21,20,22],cam2:[-22,18,21],fault:{red:['abs'],cam:[17,24,20]}});
