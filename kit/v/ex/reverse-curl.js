import {curl,barbell,holdBar} from './_wM.js';
const bar=barbell({plates:[[1.0,.4]],half:8.2,grip:5.4});
curl({secondary:['forearms'],mis:'wrist',g:180,gx:2.4,fa:[19,126],fx:[0,0],fault:{cam:[19,13,27]},cam:[20,7,29]},()=>holdBar(bar));
