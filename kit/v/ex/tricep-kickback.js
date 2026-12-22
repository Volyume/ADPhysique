import {start,dumbbell,along,out} from '../kit.js';
import {kick,redSide} from './_e_arms.js';
const db=dumbbell();redSide(1);
start({primary:'triceps',secondary:[],cam:[33,11,-7],cam2:[27,9,20],setup:{cam:[33,11,-7]},fault:{red:['shoulders','elbows']},update(r,m){kick(r,{q:1-m.set,du:60*m.bad,df:50*m.bad,dx:.14*m.bad});along(db,out.L.G,out.L.k)}});
