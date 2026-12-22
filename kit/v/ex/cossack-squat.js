import {start,claspHigh,redSide} from './_wE.js';
import {sideSquat,lr} from './_wE_side.js';
redSide(1);start({primary:'adductors',secondary:['quads','glutes'],first:'lower',phase:lr,follow:0,samples:[-1,-.5,0,.5,1],cam:[6,6,35],cam2:[-27,7,22],setup:{cam:[6,6,35]},fault:{red:['ankles','calves'],cam:[26,5,24]},update(r,m){sideSquat(r,{x:4.55,hy:3.05,hz:-1.45,p:30,up:1,arm:claspHigh,m})}});
