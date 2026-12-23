import {prone,SHP} from './_wN7.js';
// mistake: dumbbells far too heavy, the arms stall low and drift wide, the shoulders hunch up
import {start} from './_wN.js';
const LOW={u:[.80,.42,.55],f:[.70,.40,.65],k:[0,.5,-.8],e:12,p:4};
import {mixS} from './_wN7.js';
prone({cam:[20,17,-26],cam2:[-25,8,-23],setup:{cam:[33,7,4]},fault:{red:['shoulders','neck'],cam:[27,14,-20]},shape:(r,b)=>[b?mixS(SHP.Y,LOW,b):SHP.Y,r],ex:(r,b)=>({e:12*b*r,nk:-8*b*r})});
