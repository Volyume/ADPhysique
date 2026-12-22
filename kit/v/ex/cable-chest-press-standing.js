import {standPress,columns,handlesUp} from './_wB.js';
const c=columns({X:9,Z:-4.2,py:12.4,H:18}),h=handlesUp(c.P);
standPress({cam:[24,6,29],cam2:[-25,9,27],rects:c.rects,fault:{red:['quads'],cam:[34,5,14]}},r=>{h();c.set(r)});
