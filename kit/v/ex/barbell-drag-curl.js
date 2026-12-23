import {drag,barbell,holdBar} from './_wM.js';
const bar=barbell({plates:[[1.3,.42]],half:8.6,grip:5.6});
drag({gx:2.5,cam:[15,6,32],cam2:[-29,7,16]},()=>holdBar(bar));
