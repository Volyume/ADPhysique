import {start,barbell,pullW,CONV,kp,V,link,BM,box,add,rod,steel,chrome,Q} from './_wG.js';
// rack above the lifter; a band on each side hangs from the top and carries part of the bar near the floor. Slack at the top
const X0=4.45,YT=20.4,Z=1.15,XU=7.4,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.8,grip:5.0}),bn=[];
for(const s of [1,-1]){add(box(.7,YT+.8,.8),steel,V(11.0*s,(YT+.8)/2,Z));add(box(.8,.5,8),steel,V(11.0*s,.26,Z));for(const d of [1,-1])rod(V(11.0*s,.4,Z+3.4*d),V(11.0*s,5.2,Z),.2,steel);bn.push([s,link(.12,BM),link(.12,BM),link(.12,BM),link(.12,BM)]);rod(V((X0-.45)*s,YT+.0,Z-.33),V((X0+.45)*s,YT+.0,Z-.33),.01,BM)}
add(box(22.4,.7,.7),steel,V(0,YT+.4,Z));
const f=pullW(bar,{...CONV,gx:2.4,flt:{y:.35,z:-.1,p:4,spine:36,bar:.9}});
start({primary:'back',secondary:['glutes','hamstrings','traps'],cam:[27,9,-24],cam2:[-22,7,24],setup:{cam:[29,8,18]},follow:0,fault:{red:['lower_back','upper_back'],cam:[26,8,-23],phase:kp([[0,0,0],[.03,0,0],[.13,.33,1],[.32,.33,1],[.48,.33,0],[.67,1,0],[.72,1,0],[.985,0,0],[1,0,0]])},rects:[[11,Z,.8,8],[-11,Z,.8,8]],update(r,m){f(r,m);const p=bar.position,top=V(0,YT+.02,Z),slack=Math.max(0,(p.y-5.6)/3.4);
 for(const [s,a,b,c,d] of bn){const T=V(X0*s,YT,Z),B=V(X0*s,p.y-.16,p.z),M=T.clone().lerp(B,.55).add(V(0,-.0,0));const w=.30+.10*slack,bow=1.05*slack;
  a.set(T.clone().add(V(0,0,w)),M.clone().add(V(0,0,w+bow)));b.set(M.clone().add(V(0,0,w+bow)),B.clone().add(V(0,0,.2)));c.set(T.clone().add(V(0,0,-w)),M.clone().add(V(0,0,-w-bow*.6)));d.set(M.clone().add(V(0,0,-w-bow*.6)),B.clone().add(V(0,0,-.2)))}}});
