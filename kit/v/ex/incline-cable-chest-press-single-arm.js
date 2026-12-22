import {padPress,incPath,onBench,legsBench,column1,handles,V,redArm} from './_wB.js';
redArm(1);const b=onBench(32),c=column1({X:8.8,Z:-5.2,py:1.6,H:17}),h=handles(c.P,['L']),g=incPath(.35);
// free hand holds the edge of the seat pad
padPress({b,inc:32,leg:legsBench(3.3),G:g,other:()=>({G:V(-1.52,4.02,-1.6),f:V(.12,-.92,.36),k:V(0,.35,.93),pole:V(-1,.1,-.4),curl:.8}),mis:x=>({twist:-34*x,dG:V(-.1*x,.25*x,.1*x)}),cam:[24,11,27],cam2:[-22,15,27],rects:[...b.rects,...c.rects],fault:{red:['abs'],cam:[-19,21,21]}},r=>{h();c.set(r)});
