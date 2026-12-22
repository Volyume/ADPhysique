import {lying,V,lerp,ss,D} from './_wD2.js';
// r = progress through four crossings; the leg on top changes each time
const legs=(r,s,m)=>{const a=2*Math.PI*4*r,c=(1-Math.cos(a))/2,h=Math.sin(a/2);return {th:103+8*h*Math.abs(h)*s-8*m.bad,kn:4,ab:0,yw:lerp(13,-12,c),pf:32}};
lying({secondary:['adductors'],samples:[0,.125,.375,.625,.875],views:[0,.125,.375],cam:[27,17,15],cam2:[-27,13,16],setup:{cam:[27,17,15]},legs,fl:.22,phase:t=>t<=.05||t>=4.65?0:(t-.05)/4.6,
 arms:(S,s)=>({G:V(.62*s,.1,-.75),f:V(-.35*s,0,1),k:V(-s,0,-.35),pole:V(s,.12,-.2),curl:.05}),
 fault:{red:['lower_back'],phase:u=>u>=.995?[0,0,0]:[ss(0,1,u)*.35+u*.65,ss(.08,.30,u)*(1-ss(.55,.75,u)),1]}});
