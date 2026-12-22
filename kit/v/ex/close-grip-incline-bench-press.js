import {closePress,onBench,legsBench,barbell,reachY} from './_wL.js';
const b=onBench(28);
closePress({b,bar:barbell({plates:[[1.6,.45]],half:9}),secondary:['chest','front_delts'],rk:[12.2,-8.3],G0:[2.5,10.0,-3.2],leg:legsBench(3.3),cam:[27,15,17],cam2:[-26,13,19],setup:{cam:[-26,13,19]},fault:{red:['elbows','shoulders'],cam:[13,23,24]},top:S=>[S.y+reachY(.17,.15),S.z+.15],bot:S=>[S.y+.95,S.z+1.75],pole:[.35,-1,.45]});
