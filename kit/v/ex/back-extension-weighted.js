import {start,pose,V,lerp} from './_i_legs.js';
import {chestF,thumb,plateDisc} from './_f_glutes_core_neck.js';
import {HH,hyper,legs} from './_i_hyper.js';
const R=hyper(),pl=plateDisc(1.4,.32);
start({primary:'back',secondary:['glutes','hamstrings'],first:'lower',cam:[29,11,-17],cam2:[-29,11,-17],setup:{cam:[32,8,8]},fault:{red:['lower_back','upper_back'],cam:[32,8,-10]},rects:R,update(r,m){const b=m.bad,q=1-m.set,p=lerp(45,117,r)+30*q-34*b;let c;
 pose({pelvis:HH,pitch:p,spine:55*b+14*q,neck:-5+10*b+8*q,head:-4+6*b+4*q,clav:{p:12},arm:(S,s)=>{c=chestF();const f=c.d(-s*.3,.35,.9).normalize(),pm=c.d(-s,0,-.2);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:c.p(1.33*s,5.25,1.72),f,k:thumb(f,pm,s),pole:c.d(s,-.9,.1),curl:.75}},leg:legs});
 pl.position.copy(c.p(0,5.15,1.72));pl.quaternion.copy(c.R)}});
