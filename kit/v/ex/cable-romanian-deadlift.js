import {start,hingeK,V,link,dark} from './_wK.js';
import {frontTower} from './_wG.js';
import {cbar} from './_e_arms.js';
// straight bar on a low pulley in front of the lifter
const {tw,P,rects}=frontTower({PY:1.5,ZT:11.6,h:15.5,travel:2.4}),bar=cbar(2.75),cb=link(.06,dark);
start({primary:'hamstrings',secondary:['glutes','back'],first:'lower',cam:[30,6,-18],cam2:[-31,6,-11],setup:{cam:[31,7,14]},fault:{red:['lower_back'],cam:[32,6,-9]},rects,update(r,m){const c=hingeK(r,{th:[1,34],sh:[-1,2],pt:[0,68],gx:1.75,x:1.35,m,round:50,keep:.66,prot:7});
 bar.position.copy(c);const e=bar.aim(P);cb.set(e,P);tw.set(Math.max(0,Math.min(1,(e.distanceTo(P)-6.7)/2.6)))}});
