import {out} from './_wM.js';
import {uprow} from './_wMlat.js';
import {smithFrame} from './_wL.js';
const BZ=1.45,F=smithFrame(BZ);
uprow({gx:2.45,z:BZ,mis:'high',secondary:['biceps','traps'],cam:[13,5,35],cam2:[-22,7,30],setup:{cam:[13,5,35]},rects:F.rects},()=>{F.bar.position.set(0,out.L.G.y,BZ)});
