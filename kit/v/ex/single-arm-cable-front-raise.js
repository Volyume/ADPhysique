import {start,V,lerp,raiseBody,frontArm,hang,lowPulley,link,dark,out,redSide} from './_wF.js';
import {dhandle} from './_b_pull.js';
redSide(1);
const lp=lowPulley({x:4.3,z:-5,y:1.0,travel:4.8}),h=dhandle(),c=link(.06,dark);
start({cam:[29,5,24],cam2:[-22,6,30],setup:{cam:[29,5,24]},rects:lp.rects,fault:{mode:'redo',red:['hips','lower_back'],cam:[37,4,8]},update(r,M){const A=frontArm(r,0,{x0:.24,x1:.09,f0:.12,f1:.05,g:135});
 raiseBody(r,M,{kind:'swing',e:0,arm:(S,s)=>s>0?A(S,s):hang(S,s)});const o=out.L,e=h.put(o.G,o.k,lp.P.clone().sub(o.G));c.set(e,lp.P);lp.set(r)}});
