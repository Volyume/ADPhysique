import {start,barbell,pull} from './_i_legs.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5});
const f=pull(bar,{H:[[0,5.2,-2.75],[.45,7.05,-1.7],[1,7.98,-.05]],p:[[0,53],[.45,44],[1,0]],gz:[[0,.95],[.45,1.1],[1,1.22]],gx:1.5,x:3.1,yaw:38,pole:.95});
start({primary:'back',secondary:['quads','glutes','hamstrings'],cam:[26,8,-24],update(r){f(r)}});
