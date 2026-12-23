import {columns,handles} from './_g_press.js';
import {highCurl} from './_wM_high.js';
const C=columns({X:11.2,Z:.2,H:19,py:15.6,travel:3.2}),h=handles(s=>C.P(s));
highCurl({cam:[3,4,38],cam2:[-22,7,27],rects:C.rects},r=>{h();C.set(r)});
