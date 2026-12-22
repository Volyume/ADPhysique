import {padPress,incPath,onBench,legsBench,dumbbell,along,out,V,redArm} from './_wB.js';
redArm(1);const b=onBench(32),d=dumbbell();
// free hand rests flat on the stomach
padPress({b,inc:32,leg:legsBench(3.3),G:incPath(1.75),secondary:['front_delts','triceps'],other:(S,s,j,L)=>{const q=(x,u,f)=>V(x,u,f).applyAxisAngle(V(1,0,0),L.pitch*Math.PI/180);return {G:q(-.62,1.95,1.32).add(L.pelvis),f:q(.93,-.2,.12),k:q(.2,.95,.1),pole:q(-1,-.35,-.45),curl:.12,gp:.12}},mis:x=>({twist:-30*x,dG:V(-.1*x,.2*x,.05*x)}),cam:[23,17,24],cam2:[-22,19,24],rects:b.rects,fault:{red:['abs'],cam:[-19,23,20]}},()=>along(d,out.L.G,out.L.k));
