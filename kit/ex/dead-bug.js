import {start,V,lerp,ss,layY,headRest,fk as leg,bodyShadow} from './_f_glutes_core_neck.js';
import {pose,dir,fk} from './_e_arms.js';
start({primary:'abs',secondary:[],cam:[29,11,15],rects:bodyShadow,samples:[0,.5,1,-.5,-1],views:[0,.99,-.99],
 phase:t=>{t-=.1;const h=2.28,c=t<h?1:-1;if(t<=0||t>=2*h)return 0;if(c<0)t-=h;return c*(t<.95?ss(0,.95,t):t<1.2?1:1-ss(1.2,2.25,t))},
 update(q){const H=V(0,layY(-90),0),N=headRest(H,-90);
 pose({pelvis:H,pitch:-90,...N,thumb:{L:0,R:0},arm:(S,s)=>{const r=Math.max(0,q*s),a=lerp(180,259,r);return fk(S,s,{u:dir(s,a-4,.04),fa:dir(s,a+5,-.02),g:90,curl:.08,gp:.1})},
  leg:(h,s)=>{const r=Math.max(0,-q*s);return leg(h,s,lerp(180,97,r),lerp(90,5,r),1,lerp(4,16,r))}})}});
