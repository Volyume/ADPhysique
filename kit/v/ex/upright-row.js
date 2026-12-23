import {barbell,out} from './_wM.js';
import {uprow} from './_wMlat.js';
const bar=barbell({plates:[[1.45,.36]],half:8.2,grip:5.4});
uprow({gx:2.45,mis:'high',secondary:['biceps','traps']},()=>{bar.position.copy(out.L.G).setX(0)});
