import {start,V,raiseBody,frontArm,barbell,out} from './_wF.js';
const bar=barbell({plates:[[1.45,.36]],half:7.6,grip:5.4});
start({cam:[25,6,27],cam2:[-27,5,26],setup:{cam:[-27,5,26]},fault:{red:['lower_back'],cam:[29,7,-19]},update(r,M){const j=1-M.set;
 raiseBody(r,M,{arm:frontArm(r,0,{gx:2.3,a0:7,b0:21,b1:93})});bar.position.copy(out.L.G).add(out.R.G).multiplyScalar(.5)}});
