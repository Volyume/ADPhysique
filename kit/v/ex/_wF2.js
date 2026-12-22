// group wF: explosive barbell work (jerks, push press, muscle snatch, log)
import {pose as kpose,V,D,lerp,ss,clamp,rot,barbell,out,DIM,THREE,scene,add,rod,box,steel,chrome,dark,plate} from '../kit.js';
import {body,track,mix,flat,go,twice,faultSeq,sortK,ST,DIP,thumbWrap,seq,t2r,T,redArm} from './_k_ballistic.js';
import {toe,footShadows,keys} from './_c_squat_hinge.js';
export {body,track,mix,flat,go,twice,faultSeq,sortK,ST,DIP,thumbWrap,seq,t2r,T,toe,footShadows,keys,redArm,V,D,lerp,ss,clamp,rot,barbell,out,DIM,THREE,scene,add,rod,box,steel,chrome,dark,plate};
const X=V(1,0,0);
// bar channels: u height from the shoulders (0 rack .. 1 lockout, negative below), z bar in front of the shoulder joint, p elbow direction, ce shoulder raise, ka turn of a neutral handle
export const RK={u:0,z:1.28,p:[.45,-1,.8],ce:1,cp:4},LO={u:1,z:-.05,p:[1,-.35,.35],ce:17,cp:0},MIDP={u:.42,z:1.35,p:[.8,-.8,.5],ce:6};
export function bb({bar,gx=2.75,h0=.25,neutral=false,K,KB,S,x=1.45,yaw=12,split=false,...e}){const tr=track(K),tb=KB&&track(KB),fs=S&&flat(S);
 go({phase:twice,follow:0,...e,update(t,m={set:1,bad:0}){const q=1-m.set;let p=tr(t),G=null;if(tb&&m.bad>0)p=mix(p,tb(t),m.bad);if(q>0)p=mix(p,fs,q);const c={...p};for(const s of 'LR'){c[s+'.ce']=p.ce;c[s+'.cp']=p.cp||0}
  const L_=(DIM.LUP+DIM.LF)*.978;
  body(c,{x,yaw,arm:(S_,s)=>{const top=DIM.GR+Math.sqrt(L_*L_-(gx-2.17)**2-(p.z-DIM.GP)**2);G??=V(0,S_.y+h0+p.u*(top-h0),S_.z+p.z);const a=(p.ka??180)*D;
    return {G:V(gx*s,G.y,G.z),k:neutral?V(0,Math.sin(a),Math.cos(a)):V(-s,0,0),pole:V(p.p0*s,p.p1,p.p2),curl:p.c??1}},
   ...(split?{leg:(h,s)=>{const n=s>0?'L':'R',f=toe(V(x*s,.71,p['fz'+n]||0),s,p['fh'+n]||0,yaw*s*(1-.6*clamp(Math.abs(p['fz'+n]||0)/2)));f.A.y+=p['fl'+n]||0;return {...f,pole:V(.12*s,0,1)}}}:{})});
  if(split)footShadows();bar.position.copy(G);if(neutral)bar.rotation.x=-((p.ka??180)-180)*D}})}
// lowering back to the shoulders between t0 and t1
export const down=(t0,t1)=>[[t0,LO],[lerp(t0,t1,.55),{...MIDP,u:.45}],[t1,RK]];
