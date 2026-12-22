import {start,wide,chestDb} from './_wE.js';
const c=chestDb();
start({primary:'adductors',secondary:['glutes','quads'],first:'lower',cam:[9,5,35],cam2:[-29,6,19],setup:{cam:[9,5,35]},fault:{red:['knees'],cam:[-3,5,36]},update(r,m){wide(r,{x:3.15,yaw:50,h0:[8.2,-.05],h1:[4.75,-.85],p:[1,13],arm:c.arm,m});c.set()}});
