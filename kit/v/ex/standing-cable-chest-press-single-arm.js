import {standX,lowPulley,handlesUp,V,lerp,redArm} from './_wH.js';
redArm(1);const c=lowPulley({x:4.6,z:-7.2,y:12.3,h:17.5}),h=handlesUp(()=>c.P,{keys:['L']});
standX({one:true,pole:[.5,-1,-.5],cam:[27,6,25],cam2:[-20,9,30],rects:c.rects,G:(r,x)=>V(lerp(3.2,1.75,r)-1.2*x*r,lerp(12.75,13.2,r),lerp(1.75,6.4,r)+.8*x*r),j0:[3.1,10.2,2.2],body:x=>({twist:-40*x}),fault:{red:['abs'],cam:[10,14,33]}},r=>{h();c.set(r)});
