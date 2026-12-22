import {hang} from './_wD3.js';
import {lerp,ss} from './_wD2.js';
// r > 0: knees up to the figure's left. mistake: hips and ribs turn as one piece, the twist comes from the shoulders and arms
const f=(t,a)=>{t-=a;return t<=0||t>=2.2?0:t<.9?ss(0,.9,t):t<1.1?1:1-ss(1.1,2.2,t)};
hang((r,m)=>{const a=Math.abs(r),b=m.bad;return {th:lerp(2,122-14*b,a),kn:lerp(5,112,a),pf:lerp(32,22,a),t:lerp(0,32-22*b,a),up:.28*a,yaw:r*(44-4*b),tw:-r*(38-36*b),side:0,sw:0}},
 {samples:[0,.5,1,-.5,-1],views:[0,1,-1],cam:[16,3,33],cam2:[-29,4,18],fault:{red:['shoulders'],cam:[-7,4,35],phase:undefined},phase:t=>t>=4.7?0:f(t,.1)-f(t,2.35)});
