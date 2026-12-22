import {hold,V,ss,lerp,line} from './_wD2.js';
// elbows walk forward from under the shoulders to well in front of them
const w=(s,q)=>s>0?ss(0,.55,1-q):ss(.45,1,1-q);
hold({sh:2.42,ez:(s,q)=>lerp(4.75,6.75,q?w(s,q):1),cam:[28,1,19],setup:{cam:[28,1,19]},cam2:[-30,5,12],sag:.8,fault:{red:['hips','lower_back']},
 setup2:(q,A,P,line)=>line(A,lerp(2.42,3.08,1-ss(0,1,1-q)),P)});
