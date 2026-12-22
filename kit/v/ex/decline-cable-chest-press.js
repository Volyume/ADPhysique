import {padPress,decline,columns,handles,reachY,V,lerp,VA} from './_wB.js';
const b=decline(16),c=columns({X:8.6,Z:-4.6,py:1.6,H:17}),h=handles(c.P);
padPress({b,inc:-16,up:46,leg:b.leg,neck:-19,pole:[1,-1,.7],k:[-1,0,.12],G:(S,s,q)=>{const r=1-q;return V(s*(lerp(1.0,4.2,r)+.25*Math.sin(Math.PI*r)),S.y+lerp(reachY(1.17,.6),2.55,r),S.z+lerp(.6,1.6,r))},
 mis:x=>({pole:[1,lerp(-1,-.75,x),lerp(.7,-.75,x)]}),cam:[22,15,24],cam2:[-24,13,23],rects:[...b.rects,...c.rects],fault:{red:['shoulders','elbows'],phase:VA.pre,cam:[19,28,9]}},r=>{h();c.set(r)});
