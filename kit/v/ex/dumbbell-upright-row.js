import {dumbbell,dbs} from './_wM.js';
import {uprow} from './_wMlat.js';
const db=[0,1].map(()=>dumbbell());
uprow({gx:2.0,z:1.75,mis:'high',secondary:['biceps','traps']},()=>dbs(db));
