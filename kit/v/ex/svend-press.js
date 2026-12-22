import {standX,bigPlate,keepAmber,V,D,lerp,rot,Y1,X1,Z1} from './_wH.js';
keepAmber({0:'1.'});
const p=bigPlate(1.25);let C=V(0,12.4,3);
const c0=(r,x)=>V(0,lerp(12.45,12.75,r)-.0*x,lerp(2.85,6.0,r));
// plate standing on edge between two flat palms, fingers pointing away
standX({sec:[],thumb:{L:0,R:0},cam:[19,8,32],cam2:[-26,10,24],G:(r,x)=>{const c=c0(r,x);return V(.12+.30*x,c.y,c.z)},j0:null,pitch:3,leg:(q,s)=>({A:V(1.5*s,.71,.0),pole:V(.12*s,0,1)}),body:(r,x,j)=>({z:.2-.0*j}),fault:{red:['chest'],dim:0,cam:[23,9,27]},
 arm:(o,S,s,r,x,j)=>({G:o.G.clone().add(V(0,-1.6*j,-.1*j)),f:V(-s*.06,lerp(.42,.16,r)-.2*j,1).normalize(),k:V(0,1,-.2),pole:V(s,-.35-.35*r,-.2),curl:.04})},
 (r,M)=>{const x=M.bad,j=1-M.set,c=c0(r,x);p.position.copy(c).add(V(0,-1.6*j-1.15*x,-.1*j+.1*x));p.quaternion.copy(rot(X1,34*x)).multiply(rot(Z1,10*x)).multiply(rot(Y1,90))});
