import {start,V,bellShadow,kbell,pull2,hip} from './_l_kb.js';
const kb=kbell({r:1.05,hw:.8}),a=hip(1,3),b=hip(4,36),o={h0:[a.y-.03,a.z],h1:[b.y-.03,b.z],x:1.35,yaw:7,p1:73,zmin:[1.5,.9]};
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,5,-19],cam2:[-31,5,-14],setup:{cam:[30,5,17]},fault:{red:['knees','quads'],cam:[34,5,6]},update(r,m){pull2(kb,r,{...o,b:m.bad,sq:[hip(27,80).y,hip(27,80).z,38],lean:1-m.set})}});
