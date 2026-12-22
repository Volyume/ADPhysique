import {trxFeet,ss} from './_wH.js';
// one push-up, then the knees are drawn in under the body
trxFeet({secondary:['abs','triceps'],samples:[0,.5,1,-.5,-1],views:[0,1,-1],phase:t=>t<.05||t>4.62?0:t<1.25?ss(.05,1.25,t):t<1.4?1:t<2.2?1-ss(1.4,2.2,t):t<2.35?0:t<3.35?-ss(2.35,3.35,t):t<3.6?-1:-1+ss(3.6,4.62,t)});
