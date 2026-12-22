import {start,kbell,floorPress,floorRects} from './_l_kb.js';
const kb=[kbell()];
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[24,15,17],rects:floorRects,update(r){floorPress(kb,r,null)}});
