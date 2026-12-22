import {start,pose,toes,V,D,lerp,plank,box,add,rod,steel,chrome,dark} from './_wB.js';
const Z=4.9,X=2.75,Y=2.05;
for(const s of [1,-1]){rod(V(X*s,Y,Z-2.0),V(X*s,Y,Z+2.0),.19,dark);for(const z of [-1.6,1.6]){rod(V(X*s,Y,Z+z),V(X*s,.2,Z+z),.15,steel);add(box(1.9,.26,.5),steel,V(X*s,.13,Z+z))}}
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[26,4,26],cam2:[-29,7,20],setup:{cam:[-29,7,20]},fault:{red:['shoulders','elbows'],cam:[15,20,28]},follow:0,rects:[[X,Z-1.6,1.9,.5],[X,Z+1.6,1.9,.5],[-X,Z-1.6,1.9,.5],[-X,Z+1.6,1.9,.5],[.95,-8,.9,1],[-.95,-8,.9,1],[0,-1,2.6,8]],update(r,M){const x=M.bad,j=1-M.set;
 const o={kneel:j,toe:V(0,.12,-8.4),sh:lerp(7.35,2.72,r)+.75*x,phi:lerp(62,79,r),clav:{e:3*x,p:lerp(4,-8,r)},arm:(S,s)=>({G:V(X*s,Y,Z),k:V(0,0,1),pole:V(s*lerp(lerp(.75,.62,r),1.4,x),lerp(.3,-.3,x),lerp(-1,.05,x))})},g=plank(o);
 // same body again with the thumbs closed round the bars
 pose({pelvis:g.P,pitch:g.pt,neck:-14+14*j,head:-8,clav:o.clav,arm:o.arm,leg:(H,s)=>{const t=toes(V(s*.95,.12,-8.4),o.phi,s);return {A:t.A,foot:t.foot,pole:V(.05*s,-1,0)}}})}});
