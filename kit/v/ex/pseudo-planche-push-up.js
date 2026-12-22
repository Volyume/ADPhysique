import {start,V,lerp,ss,pu,palm} from './_wH.js';
const X=2.45,Z0=2.95,Z1=5.0,T=V(0,.12,-8.4);
// hands beside the lower ribs, fingers turned out, shoulders stay ahead of the hands. mistake: the hands walk forward under the shoulders
const st=(x,a)=>ss(a,a+.5,x);
start({primary:'chest',secondary:['front_delts','triceps'],first:'lower',cam:[29,6,20],cam2:[-29,8,18],setup:{cam:[-29,8,18]},fault:{red:['wrists'],cam:[34,7,12],phase:u=>u<.17?[0,u/.17,1]:u<.30?[ss(.17,.30,u),1,1]:u<.34?[1,1,1]:u<.46?[1-ss(.34,.46,u),1,1]:u<.62?[0,1-(u-.46)/.16,1]:u<.79?[ss(.62,.79,u),0,0]:u<.82?[1,0,0]:[1-ss(.82,.985,u),0,0]},follow:0,rects:[[X,Z0,1.1,2],[-X,Z0,1.1,2],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set;
 pu({kneel:j,toe:T,sh:lerp(lerp(4.62,4.98,x),1.95,r),phi:lerp(lerp(76,68,x),86,r),clav:{e:2,p:lerp(9,-3,r)},arm:(S,s)=>{const w=st(x,s>0?0:.5),Z=lerp(Z0,Z1,w),o=palm(X,Z,s,-32);o.G.y+=.55*Math.sin(Math.PI*w);return {...o,pole:V(s*lerp(.45,.55,r),.3,-1)}}})}});
