import {start,barbell} from '../kit.js';
import {sit,fore,holdBar,wbench} from './_e_arms.js';
const bn=wbench(),bar=barbell({plates:[[1.2,.36]],half:5.9,grip:4.3});
start({primary:'forearms',secondary:[],cam:[17,12,23],rects:bn.rects,update(r){sit({arm:(S,s)=>fore(S,s,r)});holdBar(bar)}});
