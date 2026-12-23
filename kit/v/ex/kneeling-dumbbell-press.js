import {start,V,TS,dbPress,pressBody,pairDB,kneelLegs,VA} from './_wF.js';
const db=pairDB();
start({secondary:TS,cam:[19,5,32],cam2:[-28,7,23],setup:{cam:[-25,6,26]},rects:[[1.25,-1.8,1.1,4.6],[-1.25,-1.8,1.1,4.6]],fault:{red:['lower_back'],cam:[29,7,-19]},update(r,M){const j=1-M.set;
 pressBody(r,M,{y:3.86,leg:kneelLegs(1.25),arm:(S,s)=>VA.curlUp(dbPress(r)(S,s),s,j,V(2.9,3.6,1.4),1.3)});db()}});
