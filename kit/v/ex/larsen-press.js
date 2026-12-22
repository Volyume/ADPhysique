import {benchX,barbell,V,lerp,rot,ss,X1,Y1} from './_wH.js';
// legs held out straight and clear of the floor. w = how far they have dropped to stand on it
const legs=(H,s,M)=>{const x=M.bad,j=1-M.set,w=Math.max(ss(0,1,x),ss(.35,1,j)),A0=V(1.05*s,4.80,7.87),A1=V(2.2*s,.71,2.9),A=A0.lerp(A1,w).add(V(0,.5*Math.sin(Math.PI*w),.2*Math.sin(Math.PI*w)));return {A,pole:V(.12*s,1,.35*w),foot:rot(Y1,s*lerp(4,6,w)).multiply(rot(X1,-68*(1-w)))}};
benchX(barbell(),{legs,cam:[24,18,18],cam2:[-22,16,22],setup:{cam:[-25,17,20]},rects:[],fault:{red:['quads','glutes'],cam:[27,14,17]}});
