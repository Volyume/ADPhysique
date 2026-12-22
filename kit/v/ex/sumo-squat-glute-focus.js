import {start,wide,chestDb,topFault} from './_wE.js';
const c=chestDb();
start({primary:'glutes',secondary:['hamstrings'],first:'lower',cam:[24,6,-26],cam2:[17,5,32],setup:{cam:[17,5,32]},fault:{red:['calves','ankles'],cam:[31,4,-10],phase:topFault},update(r,m){wide(r,{x:2.85,yaw:34,h1:[4.95,-1.55],p:[2,24],arm:c.arm,m,flt:'toes'});c.set()}});
