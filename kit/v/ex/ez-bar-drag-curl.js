import {drag,V,D,ez,EZX,EZY,EZA,holdBar} from './_wM.js';
const bar=ez({R:1.25});
drag({gx:EZX,cam:[15,6,32],cam2:[-29,7,16],k:s=>V(s*Math.cos(EZA*D),Math.sin(EZA*D)*.75,Math.sin(EZA*D)*.6)},()=>holdBar(bar,EZY));
