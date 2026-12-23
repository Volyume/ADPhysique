import {curl,barbell,holdBar} from './_wM.js';
const bar=barbell({plates:[[1.2,.42]],half:8.4,grip:5.6});
curl({gx:.95,fa:[21,134],fx:[-.42,-.42],ux:.02,fault:{cam:[21,9,27]},cam:[11,6,34],cam2:[-29,7,18]},()=>holdBar(bar));
