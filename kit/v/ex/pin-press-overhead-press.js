import {start,V,lerp,TS,barbell,barPath,barArm,headBack,pressBody,VA,box,add,rod,steel,chrome,dark} from './_wF.js';
const bar=barbell({plates:[[2.25,.42],[1.75,.3]],half:10,grip:6.2}),Y0=14.1,X=5.05,ZU=2.7,H=21;
for(const s of [1,-1]){for(const z of [ZU,-ZU]){add(box(.6,H,.6),steel,V(X*s,H/2,z));for(let i=0;i<9;i++)add(box(.62,.16,.16),dark,V(X*s,4+i*1.8,z))}rod(V(X*s,Y0-.36,-ZU-.55),V(X*s,Y0-.36,ZU+.55),.22,chrome);add(box(.7,.45,7),steel,V(X*s,.24,0));add(box(.55,.5,2*ZU),steel,V(X*s,H-.1,0))}
add(box(2*X,.5,.6),steel,V(0,H-.1,-ZU));add(box(2*X,.45,.6),steel,V(0,.24,-3.2));
start({secondary:TS,cam:[17,4,34],cam2:[-12,6,34],setup:{cam:[-12,6,34]},rects:[[X,0,.7,7],[-X,0,.7,7],[0,-3.2,10,.6]],fault:{red:['lower_back'],cam:[22,6,-27]},update(r,M){const j=1-M.set;let G=null;
 pressBody(r,M,{h:headBack(r),sq:.3,sl:.6,arm:(S,s)=>{G??=barPath(r,Y0,S.y,{});return VA.grab(barArm(G,r)(S,s),s,j,V(2.95,8.3,1.0),V(.2,0,1.3))}});bar.position.copy(G)}});
