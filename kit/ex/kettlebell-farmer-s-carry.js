import * as F from './_k_ballistic.js';
const {FL,frontF,snUp,snDown,press,lower,carry,SIDE,BUP,cleanUp,cleanDown,Lw,Bw,sortK,backL,preB,kb,ST,SET,HIKE,HANG,DIP,RACK,OVER,PULL,TURN,FREE,CAMB}=F;
carry({primary:'traps',secondary:['forearms','abs'],cam:[24,8,-27],arms:{LR:{...SIDE,ce:-2}},bells:[{s:1},{s:-1}].map(o=>({...o,hang:1}))});
