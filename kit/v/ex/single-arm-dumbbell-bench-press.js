import {padPress,onBench,legsBench,dumbbell,along,out,V,lerp,reachY,redArm} from './_wH.js';
redArm(1);const b=onBench(0),d=dumbbell();
// the free hand rests flat on the stomach
padPress({b,inc:0,up:42,leg:legsBench(),G:(S,s,q)=>{const r=1-q;return V(s*(lerp(1.75,4.35,r)+.25*Math.sin(Math.PI*r)),lerp(S.y+reachY(.42,.2),7.75,r),lerp(-5.3,-4.35,r))},k:[-1,0,.12],pole:[1,-1,.55],
 other:(S,s,j,L)=>{const q=(x,u,f)=>V(x,u,f).applyAxisAngle(V(1,0,0),L.pitch*Math.PI/180);return {G:q(-.62,1.95,1.32).add(L.pelvis),f:q(.93,-.2,.12),k:q(.2,.95,.1),pole:q(-1,-.35,-.45),curl:.12,gp:.12}},
 mis:x=>({twist:-30*x,dG:V(-.1*x,.2*x,.05*x)}),cam:[23,17,20],cam2:[-22,19,22],rects:b.rects,fault:{red:['abs'],cam:[-19,24,16]}},()=>along(d,out.L.G,out.L.k));
