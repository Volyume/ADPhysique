import {start,pose,V,lerp,TS,dbPress,pairDB,floorLegs,floorSitRects,VA} from './_wF.js';
const db=pairDB();
start({secondary:TS,cam:[21,8,29],cam2:[-29,8,21],setup:{cam:[-26,8,25]},rects:floorSitRects,fault:{red:['lower_back'],cam:[29,7,-19]},update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,.98,0),pitch:0-17*x-3*j,spine:15*j-10*x,neck:9*j+8*x,clav:{e:lerp(1,17,r)},leg:floorLegs(),arm:(S,s)=>VA.curlUp(dbPress(r,{z0:.75,z1:.1+.3*x})(S,s),s,j,V(1.7,2.65,3.3),1.0)});db()}});
