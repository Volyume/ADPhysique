import {start,barbell} from './_wE.js';
import {pull} from './_i_legs.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:6.5});
const f=pull(bar,{H:[[0,5.2,-2.75],[.45,7.05,-1.7],[1,8.28,.05]],p:[[0,53],[.45,44],[1,-1]],gz:[[0,.95],[.45,1.1],[1,1.32]],gx:1.5,x:3.0,yaw:36,pole:.92,flt:{y:0,z:0,p:-17,spine:-16,bar:.12}});
start({primary:'glutes',secondary:['hamstrings','quads'],cam:[27,8,-22],cam2:[-30,7,-14],setup:{cam:[24,8,28]},fault:{red:['lower_back'],cam:[33,6,-6]},update(r,m){f(r,m)}});
