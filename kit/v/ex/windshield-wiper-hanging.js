import {hang,lerp,ss,WAVE,waveRush} from './_wJ.js';
// straight legs held at hip height turn from side to side under still shoulders. mistake: legs thrown across, the whole body swings
hang((r,m)=>{const b=m.bad,q=1-m.set;return {up:.45*b*Math.abs(r),th:lerp(96,6,ss(0,.75,q)),kn:4,pf:32,t:lerp(20,2,q),yaw:r*(52+10*b),tw:-r*(45-15*b),side:-r*(3+6*b)}},
 {...WAVE,cam:[13,5,33],cam2:[-28,7,19],fault:{red:['lower_back','shoulders'],cam:[-8,8,34],phase:waveRush}});
