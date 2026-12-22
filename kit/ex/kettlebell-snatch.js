import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB}=F;
const f=frontF();
kb({primary:'back',secondary:['glutes','hamstrings'],cam:CAMB,vt:[0,.8,1.8],K:sortK([[0,f],[.12,f],[.4,{L:{fl:0}}],backL(.8),[1.3,{R:FREE(6)}]],snUp(.8,Lw),snDown(2.35,Lw),[preB(3.3),backL(3.3),[2.35,{R:FREE(6)}],[2.9,{R:FREE(4)}],[3.85,{dn:.5,L:{fl:.7}}],[4.15,f],[4.7,f]])});
