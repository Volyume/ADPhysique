import {start,V,lerp,ss,clamp,rot,win,footShadows,pose} from './_wJ.js';
const Y=V(0,1,0),X=V(1,0,0);
// side walk of _wJ with a shallower pick-up: low = share of the depth
export function sideWalkL({low=.5,arm,place,bad=()=>({}),n=6,...e}){const t0=.1,t1=4.55,d=(t1-t0)/n,x=1.0,phase=t=>t<=t0||t>=t1?0:(t-t0)/(t1-t0);
 start({primary:'abs',secondary:[],follow:0,samples:[0,.083,.25,.4],views:[0,.083,.25],phase,...e,fault:{phase:u=>u>=.99?[0,0,0]:[u,ss(.06,.28,u)*(1-ss(.52,.70,u)),1],...e.fault},update(r,m){const b=m.bad,q=1-m.set,u=r*n,i=clamp(Math.floor(u),0,n-1),k=clamp(u-i),l=u>0&&u<n?Math.sin(Math.PI*ss(0,1,k)):0,sw=i%2?-1:1,env=ss(0,.6,u)*(1-ss(n-.6,n,u)),f=bad(b),h=low*(1-win(q,.05,.92));
  pose({pelvis:V(-.16*Math.sin(Math.PI*clamp(u,0,n))*env+(f.hx||0),8.52-.05*l-3.5*h,-2.5*h),pitch:1+46*h+(f.p||0),spine:2+8*h+(f.sp||0),side:f.side||0,neck:-10*h+(f.nk||0),head:-10*h,clav:{L:{e:lerp(-3,-7,b),p:0},R:{e:-3+(f.re||0),p:0}},
   leg:(H,s)=>{const a=s===sw?l:0,g=a*(1-k*.75);return {A:V(x*s,.71+1.15*a,.85*a),foot:rot(Y,6*s).multiply(rot(X,20*g)),pole:V(.12*s,0,1)}},arm:(S,s)=>arm(S,s,m,h)});footShadows();place(m)}})}
