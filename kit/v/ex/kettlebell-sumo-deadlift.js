import {midFault,start,kbell,pull2,floorPitch,bellShadow} from './_l_kb.js';
const kb=kbell({r:1.05,hw:.8}),o={h0:[8.36,0],h1:[5.85,-2.0],x:2.9,yaw:36,kp:.85,zmin:[1.45,.5]};o.p1=floorPitch(kb,o);
const sh=bellShadow(kb);
start({primary:'glutes',secondary:['hamstrings','adductors'],first:'lift',cam:[24,7,-26],cam2:[-29,7,17],setup:{cam:[24,7,24]},fault:{red:['knees'],cam:[13,6,33],phase:midFault(.38)},update(r,m){pull2(kb,1-r,{...o,q:1-m.set,b:m.bad,cave:-.35});sh()}});
