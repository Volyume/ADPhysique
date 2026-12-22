import {redSide,start,barbell,walkLunge,walkPhase,walkFault,groundLines,WS,rackArm,barOnBack} from './_wC.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.5}),ln=groundLines(WS*2/5,{fade:[-12,-9,9,13],n:9,z0:-14});
redSide(1);start({primary:'quads',secondary:['glutes'],phase:walkPhase,follow:0,samples:[0,.12,.245,.38,.62,.745],cam:[28,5,19],cam2:[-28,5,20],setup:{cam:[28,5,19]},fault:{red:['knees'],cam:[34,4,8],phase:walkFault},update(r,m){walkLunge(r,m,ln,{arm:rackArm(3.8)});barOnBack(bar)}});
