import {start,V,D,lerp,ss,out,pose,dir,fk,fkd,stand,hang,vSlouch} from './_wM.js';
// upper arm out at shoulder height, hand curled in to the head. one: left arm only
export function highCurl({one=false,cam,cam2,scam,fcam,rects},put){
 start({cam,cam2,setup:{cam:scam||cam},fault:{red:['shoulders','elbows'],cam:fcam||cam},rects,update(r,m){const b=m.bad,q=1-m.set;
  pose({...vSlouch({pelvis:V(0,8.55,0),clav:one?{L:{e:9-6*b},R:{e:-1}}:{e:9-6*b}},0),neck:6*q,leg:stand(1.6),thumb:one?{R:.4}:undefined,arm:(S,s)=>{if(one&&s<0)return hang(S,s);
   const el=lerp(5,-48,b)-10*q,u=V(s*Math.cos(el*D),Math.sin(el*D),.10),t=(lerp(one?22:12,127,r)-20*b*r-8*q)*D;return fkd(S,s,{u,fa:V(s*Math.cos(t),Math.sin(t),.10+.05*r),k:V(0,-.0,-1)})}});put(r,m)}})}
