import {start,kbell,pull2,hip} from './_l_kb.js';
const kb=kbell({r:1.05,hw:.8}),a=hip(1,3),b=hip(4,36),o={h0:[a.y-.03,a.z],h1:[b.y-.03,b.z],x:1.35,yaw:7,p1:73,zmin:[1.5,.9]};
start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[30,5,-19],update(r){pull2(kb,r,o)}});
