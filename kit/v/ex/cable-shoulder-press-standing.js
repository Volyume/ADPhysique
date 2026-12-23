import {start,V,TS,dbPress,pressBody,VA} from './_wF.js';
import {columns,handles} from './_g_press.js';
const c=columns({X:7.6,Z:-.3,py:3.4,travel:4.4,H:22.3}),h=handles(c.P);
start({secondary:TS,cam:[13,5,35],cam2:[-27,6,24],setup:{cam:[-20,5,31]},rects:c.rects,fault:{red:['lower_back','abs'],cam:[24,7,-25]},update(r,M){const j=1-M.set;
 pressBody(r,M,{x:1.6,arm:(S,s)=>VA.curlUp(dbPress(r,{z0:.7})(S,s),s,j,V(3.0,8.1,1.6),1.2)});h();c.set(r)}});
