import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB}=F;
const f=frontF();
kb({primary:'front_delts',secondary:['glutes','traps'],cam:[-16,6,32],vt:[0,1.45,2.3],K:sortK([[0,f],[.1,f],[.35,{L:{fl:0}}],backL(.65),[1.25,{R:FREE(5)}]],cleanUp(.65,Lw,.8,1.75,1),[[1.62,Lw(RACK)]],press(1.65,2.25,Lw),lower(2.5,3.0,Lw),[[2.5,ST],[3.0,ST]],cleanDown(3.05,Lw,.75),[preB(3.8),backL(3.8),[3.2,{R:FREE(4)}],[4.25,{dn:.5,L:{fl:.7}}],[4.55,f],[4.7,f]])});
