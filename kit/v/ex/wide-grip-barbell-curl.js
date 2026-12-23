import {curl,barbell,holdBar} from './_wM.js';
const bar=barbell({plates:[[1.25,.42]],half:9.2,grip:6.4});
curl({mis:'swing',gx:4.0,fa:[20,134],fx:[.42,.42],ux:.12,st:1.5,fault:{cam:[34,9,-9]},cam:[11,6,34],cam2:[-29,7,18]},()=>holdBar(bar));
