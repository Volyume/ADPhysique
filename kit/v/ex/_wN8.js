// standing on a band, an end in each hand
import {start,pose,V,D,X,lerp,ss,rot,out} from './_wN.js';
import {shapeArm} from './_wN7.js';
import {footBand,stand} from './_wF.js';
// shape(r,b)->[shape,w]; ex(r,b)->{pt,sp,z,e,nk}
export function bandUp({shape,ex=()=>({}),fx=1.3,hang=[.16,-1,.10],hk=[-.35,0,1],...o}){const band=footBand(fx);
 start({primary:'rear_delts',secondary:['traps'],...o,update(r,m){const b=m.bad,q=1-m.set,E=ex(r,b),[S_,w]=shape(r,b),pt=1+(E.pt||0),R=rot(X,pt+(E.sp||0));
  pose({pelvis:V(0,8.55-.05*Math.abs(E.z||0),E.z||0),pitch:pt,spine:16*q+(E.sp||0),neck:9*q+(E.nk||0),clav:{e:S_.e*w+(E.e||0),p:lerp(3,S_.p,w)+6*q},leg:stand(fx),arm:(S,s)=>shapeArm(S,s,S_,w,R,{hang,hk})});band()}})}
