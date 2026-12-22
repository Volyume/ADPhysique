import {start,dumbbell,along,out} from '../kit.js';
import {kick} from './_e_arms.js';
const db=dumbbell();
start({primary:'triceps',secondary:[],cam:[33,11,-7],update(r){kick(r);along(db,out.L.G,out.L.k)}});
