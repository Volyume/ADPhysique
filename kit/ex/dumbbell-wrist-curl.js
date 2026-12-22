import {start,dumbbell,along,out} from '../kit.js';
import {sit,fore,wbench} from './_e_arms.js';
const bn=wbench(),db=[dumbbell({r:.55,w:.62}),dumbbell({r:.55,w:.62})];
start({primary:'forearms',secondary:[],cam:[27,12,13],rects:bn.rects,update(r){sit({arm:(S,s)=>fore(S,s,r)});['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
