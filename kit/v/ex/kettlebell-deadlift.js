import {midFault,start,kbell,pull2,floorPitch,bellShadow,hip} from './_l_kb.js';
const kb=kbell({r:1.05,hw:.8}),h=hip(9,60),o={h0:[8.54,0],h1:[h.y-.05,h.z],x:1.8,yaw:12,kp:.2,zmin:[1.5,.75]};o.p1=floorPitch(kb,o);
const sh=bellShadow(kb);
start({primary:'hamstrings',secondary:['glutes','back'],first:'lift',cam:[27,6,-23],cam2:[-31,6,-10],setup:{cam:[31,6,10]},fault:{red:['lower_back','upper_back'],cam:[34,5,-6],phase:midFault(.38)},update(r,m){pull2(kb,1-r,{...o,q:1-m.set,b:m.bad,fwd:2.3,round:46});sh()}});
