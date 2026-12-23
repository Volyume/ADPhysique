import {bandUp} from './_wN8.js';
import {mixS} from './_wN7.js';
// hands up and out into a W, elbows at shoulder height. mistake: the elbows stay by the ribs, the shoulders shrug
const W={u:[.96,-.10,-.20],f:[.38,.90,.12],k:[-.75,0,-.65],e:2,p:-14},LOW={u:[.42,-.95,.05],f:[.42,.80,.55],k:[-.8,.1,-.5],e:24,p:0};
bandUp({cam:[-20,9,-29],cam2:[23,6,28],setup:{cam:[27,6,24]},fault:{red:['traps','elbows'],cam:[-17,8,-31]},shape:(r,b)=>[b?mixS(W,LOW,b):W,r]});
