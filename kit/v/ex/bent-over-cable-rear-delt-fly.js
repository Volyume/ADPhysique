import {hinged,shapeArm} from './_wN7.js';
import {V,tower,pulley,link,box,add,steel,dark,out,lerp} from './_wN.js';
import {dhandle} from './_h_pull.js';
// one stack in front with two low pulleys, trunk bent over and still. mistake: the trunk heaves up
const Z=12.6,tw=tower({z:Z,h:14,travel:4.2}),P=s=>V(1.75*s,1.3,Z-1.4);add(box(4.6,.7,.5),steel,V(0,1.3,Z-.75));for(const s of [1,-1])pulley(P(s));
const h=[dhandle(),dhandle()],c=[link(.06,dark),link(.06,dark)],T={u:[.98,.05,-.10],f:[.95,.06,.24],k:[0,1,0],e:0,p:-14};
hinged({p:62,a:33,sh:10,cam:[-20,14,-28],cam2:[26,10,-21],setup:{cam:[33,7,2]},fault:{red:['lower_back'],cam:[31,9,-15]},rects:tw.rects,shape:(r,b)=>[T,r],ex:(r,b)=>({pt:-38*b*r,a:-15*b*r,sh:-3*b*r,sp:-12*b*r,nk:6*b*r}),
 arm:(S,s,{sh,w,R})=>shapeArm(S,s,sh,w,R,{hang:[-.02,-1,.22],hf:[-.06,-1,.38],hk:[0,.35,1]}),
 rig:r=>{[1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],t=P(s).add(V(0,.35,-.2));c[i].set(h[i].put(o.G,o.k,t.clone().sub(o.G)),t)});tw.set(r)}});
