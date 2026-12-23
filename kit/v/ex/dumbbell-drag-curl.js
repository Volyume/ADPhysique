import {drag,dumbbell,dbs} from './_wM.js';
const db=[dumbbell(),dumbbell()];
drag({gx:2.35,z:1.6,set:'slouch',cam:[27,7,20],cam2:[-24,7,24]},()=>dbs(db));
