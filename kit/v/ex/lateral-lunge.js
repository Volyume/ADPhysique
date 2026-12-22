import {start,chestDb,redSide} from './_wE.js';
import {sideSquat,lr} from './_wE_side.js';
const c=chestDb();
redSide(1);start({primary:'adductors',secondary:['quads','glutes'],first:'lower',phase:lr,follow:0,samples:[-1,-.5,0,.5,1],cam:[8,6,34],cam2:[-27,7,21],setup:{cam:[8,6,34]},fault:{red:['knees'],cam:[4,5,35]},update(r,m){sideSquat(r,{x0:1.2,x:6.1,hy:5.0,hz:-2.0,hx:1.5,p:30,yaw:9,arm:()=>c.arm,m,flt:'cave'});c.set()}});
