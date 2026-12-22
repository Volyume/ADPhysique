import {standX,columns,handles,V,lerp} from './_wH.js';
const c=columns({X:9,Z:-1.6,py:12.6,H:18}),h=handles(c.P);
// two handles held palm to palm in front of the breastbone
standX({sec:['triceps'],cam:[17,8,33],cam2:[-26,10,24],rects:c.rects,k:[0,1,.0],pole:[.55,-1,-.35],j0:null,G:(r,x)=>V(.36+1.5*x,lerp(12.35,12.9,r),lerp(2.75,6.15,r)-.15*x),fault:{red:['chest'],dim:0,cam:[12,14,32]},
 arm:(o,S,s,r,x,j)=>({G:o.G.clone().add(V(1.6*s*j,-.5*j,.1*j)),f:V(-s*lerp(.8,.36,r)*(1-.75*x),lerp(.12,.02,r),1).normalize()})},r=>{h();c.set(r)});
