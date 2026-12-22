import {padPress,incPath,onBench,legsBench,columns,handles,V} from './_wB.js';
const b=onBench(32),c=columns({X:8.8,Z:-5.2,py:1.6,H:17}),h=handles(c.P);
padPress({b,inc:32,leg:legsBench(3.3),G:incPath(1.35),mis:x=>({dG:V(.2*x,-.45*x,-2.6*x)}),cam:[24,13,24],cam2:[-25,12,24],rects:[...b.rects,...c.rects],fault:{red:['front_delts','shoulders'],cam:[26,8,21]}},r=>{h();c.set(r)});
