import {start,kbell,pull2,floorPitch,bellShadow} from './_l_kb.js';
const kb=kbell({r:1.05,hw:.8}),o={h0:[8.36,0],h1:[5.85,-2.0],x:2.9,yaw:36,kp:.85,zmin:[1.45,.5]};o.p1=floorPitch(kb,o);
const sh=bellShadow(kb);
start({primary:'glutes',secondary:['hamstrings','adductors'],first:'lift',cam:[24,7,-26],update(r){pull2(kb,1-r,o);sh()}});
