import {start,chestDb,redSide} from './_wE.js';
import {sideSquat,lr} from './_wE_side.js';
const c=chestDb();
redSide(-1);start({primary:'adductors',secondary:['quads','glutes'],first:'lower',phase:lr,follow:0,samples:[-1,-.5,0,.5,1],cam:[-7,6,35],cam2:[27,7,22],setup:{cam:[-7,6,35]},fault:{red:['ankles','calves'],cam:[-26,5,24]},update(r,m){sideSquat(r,{x:4.7,hy:3.75,hz:-1.7,p:27,arm:()=>c.arm,m,flt:'straight'});c.set()}});
