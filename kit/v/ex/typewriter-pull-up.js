import {start,pullstation,archer,V,lerp,ss,kp} from './_wG.js';
// r: 0 hang, 1 = top in the middle, 2 = at the left hand, 3 = at the right hand, 4 = middle, 5 = hang (= 0)
const rects=pullstation({x:7.2});
export const path=t=>{const T=[[.05,0],[.95,1],[1.65,2],[2.95,3],[3.6,4],[4.62,5]];if(t<=T[0][0]||t>=T[5][0])return 0;for(let i=0;i<5;i++)if(t<T[i+1][0])return T[i][1]+ss(T[i][0],T[i+1][0],t);return 0};
const fph=u=>{const K=[[0,0,0],[.12,1,0],[.21,2,0],[.32,2.5,1],[.46,2.5,1],[.60,2,0],[.73,3,0],[.81,4,0],[.985,5,0],[1,5,0]];let i=0;while(i<K.length-2&&u>K[i+1][0])i++;const w=ss(K[i][0],K[i+1][0],u),r=lerp(K[i][1],K[i+1][1],w);return [r>=5?0:r,lerp(K[i][2],K[i+1][2],w),1]};
start({primary:'back',secondary:['biceps'],cam:[-7,3,-35],cam2:[17,5,31],setup:{cam:[-32,2,12]},samples:[0,1,2,2.5,3,4],views:[1,2,3],phase:path,follow:0,fault:{red:['elbows','shoulders'],cam:[-9,3,-34],phase:fph},rects,update(r,m){const h=r<1?r:r>4?5-r:1,x=r<=1||r>=4?0:r<2?ss(0,1,r-1)*.5+(r-1)*.5:r<3?1-2*(r-2):-1+((r-3)*.5+ss(0,1,r-3)*.5);
 typew(h,x,m)}});
import {typew} from './_wG.js';
