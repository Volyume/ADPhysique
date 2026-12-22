import {start,kbell,rack,onArm,rackSquat} from './_l_kb.js';
const kb=[kbell(),kbell()];
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[24,5,28],update(r){rackSquat(r,rack);onArm(kb[0],'L');onArm(kb[1],'R')}});
