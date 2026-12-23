import {start,V,shr,hangArm,rollFault,barbell,out,lerp} from './_wN.js';
// bar rests against the glutes; the way up is short. mistake: forcing more height by rolling the shoulders
const bar=barbell({plates:[[2.25,.42],[1.75,.3]],half:9.6,grip:6.4}),Z=-1.62;
start({primary:'traps',cam:[21,9,-27],cam2:[-29,8,-14],setup:{cam:[31,7,-12]},fault:{red:['shoulders','neck'],cam:[33,9,-10],phase:rollFault},update(r,m){const w=m.bad*(m.f||0);
 shr(r,(S,s)=>hangArm(S,s,2.4,Z,{pole:[.55,0,-1]}),m,{e:[-6,14+4*m.bad],p:[-4,-6],pitch:3,roll:w});bar.position.set(0,out.L.G.y,Z)}});
