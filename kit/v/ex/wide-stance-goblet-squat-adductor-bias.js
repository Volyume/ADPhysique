import {start,wide,chestDb} from './_wE.js';
const c=chestDb();
start({primary:'adductors',secondary:['quads','glutes'],first:'lower',cam:[-13,5,34],cam2:[29,6,17],setup:{cam:[-13,5,34]},fault:{red:['knees'],cam:[3,5,36]},update(r,m){wide(r,{x:2.95,yaw:47,h0:[8.26,-.05],h1:[4.55,-.95],p:[1,14],arm:c.arm,m});c.set()}});
