import {start,pose,V,lerp,TS,barbell,barPath,barArm,headBack,floorLegs,floorSitRects} from './_wF.js';
const bar=barbell({plates:[[2.0,.42]],half:9.4,grip:6.2});
start({secondary:TS,cam:[20,8,30],cam2:[-28,8,22],setup:{cam:[-26,8,25]},rects:floorSitRects,fault:{red:['lower_back'],cam:[28,7,-23]},update(r,M){const x=M.bad,j=1-M.set,h=headBack(r);let G=null;
 pose({pelvis:V(0,.98,0),pitch:-1.5*h-17*x-3*j,spine:15*j-10*x,neck:-12*h+9*j+8*x,head:-8*h,clav:{e:lerp(0,17,r)},leg:floorLegs(),arm:(S,s)=>{G??=barPath(r,S.y+.25-.3*j,S.y,{z0:1.55,z1:.15+.35*x}).add(V(0,-.62*x*r,.8*j));return barArm(G,r,2.75,j)(S,s)}});bar.position.copy(G)}});
