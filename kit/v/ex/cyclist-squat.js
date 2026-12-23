import {start,V,lerp,sqL,barbell,rackArm,barOnBack,wedgeFoot,wedgeH,wedgeBlock} from './_wI.js';
const W=19,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});wedgeBlock(W,4.0,-.95);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[30,5,18],cam2:[-25,5,26],setup:{cam:[30,5,18]},fault:{red:['ankles','knees'],cam:[33,4,8]},rects:[[0,.4,4.0,2.8]],update(r,m){const b=m.bad;
 sqL(r,{...m,set:1},{yf:wedgeH(W),sh:[2,46],th:[4,100],barZ:[-.1,.6],dsh:5*b,dy:-.55*(1-m.set)+.42*b,dz:.6*b,dp:7*(1-m.set)+3*b,clav:{e:4,p:-10},arm:rackArm(3.8),leg:(h,s)=>({...wedgeFoot(W,.95,s,33*b,6),pole:V(.12*s,.1,1)})});barOnBack(bar)}});
