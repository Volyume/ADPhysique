import {dip,V,lerp,ringRig,ringHand} from './_wL.js';
const g=ringRig();
// rings stay close to the ribs. mistake: they drift out to the sides
dip({Y:10.4,p:[6,18],fault:{red:['shoulders'],cam:[10,7,33]},cam:[17,7,-29],cam2:[19,6,28],setup:{cam:[19,6,28]},rects:g.rects,arm:(S,s,{r,x})=>({G:V(s*(lerp(2.45,2.55,r)+1.9*x*r),10.4+.0*x,.2),...ringHand(s,lerp(78,66,r)),pole:V(s*(.25+1.0*x),.1,-1),curl:1})},()=>g.put(1));
