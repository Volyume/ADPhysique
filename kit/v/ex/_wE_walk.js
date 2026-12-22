import {start,walk,t2r,r2t,ss,lerp,loopBand,thighBand,ankleBand,clasp} from './_wE.js';
// steps out to the figure's left and back again. w = half stance, d = step length, t0/dt = rhythm
export const sideSteps=(w,d,n=2,t0=.12,dt=.55)=>{const S=[];let x=0,t=t0;const p=(k,X)=>{S.push([t,t+dt*.86,k,X,0]);t+=dt};for(let i=0;i<n;i++){x+=d;p('L',x+w);p('R',x-w)}for(let i=0;i<n;i++){x-=d;p('R',x-w);p('L',x+w)}return S};
// forward and out on a diagonal, then the same way back
export const diagSteps=(w,d,z0=0,t0=.12,dt=.72)=>{const S=[];let t=t0;for(const [k,z] of [['L',d],['R',2*d],['L',3*d],['L',d],['R',0],['L',0]]){S.push([t,t+dt*.88,k,k==='L'?w:-w,z0+z]);t+=dt}return S};
export function bandWalk({band='thigh',w=1.5,d=1.35,diag=0,z0=0,flt='cave',opt={},...ex}){const bd=loopBand(band==='thigh'?.62:.5),f0={L:[w,z0],R:[-w,z0]},S=diag?diagSteps(w+diag,d,z0):sideSteps(w,d),SB=diag?diagSteps(w-.35,d*.42,z0):S;
 // back to the start width before the loop closes
 if(diag){S[4][3]=-w;S[5][3]=w;SB[4][3]=-w;SB[5][3]=w}
 start({primary:'glutes',follow:0,phase:t2r,samples:[-.9,-.75,-.5,-.25,0,.25,.5,.75,.9],views:[.3,.6,-.6],setup:{cam:ex.cam2},...ex,fault:{phase:u=>[t2r(Math.min(4.7,u*4.7)),ss(.05,.2,u)*(1-ss(.52,.64,u)),1],...ex.fault},update(r,m){const t=r===0?0:r2t(r),b=m.bad,sh=flt==='short'&&m.f;
  let steps=S;if(sh)steps=[...SB.slice(0,3),...S.slice(3)];
  walk(t,{f0,steps,m,arm:clasp,cave:flt==='cave'?b:0,tall:flt==='tall'?b*(.75+.25*Math.cos(2*Math.PI*(t-.1)/1.1)):0,...opt});
  if(band==='thigh')thighBand(bd,.74,.68);else ankleBand(bd,.72,.50+(sh?.16*b:0))}})}
