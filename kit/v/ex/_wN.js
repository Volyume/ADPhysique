// group wN: shrugs, loaded walks, olympic lifts, face pulls, rear delt work, rotations
import {start as start0,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,bench,tower,pulley,link,box,add,rod,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi} from '../kit.js';
import {pose,dir,fk} from './_e_arms.js';
import {hip,drop,LEN,slouch,rollFault,footShadows,toe,startFault} from './_c_squat_hinge.js';
export * from '../kit.js';
export {pose,dir,fk,hip,drop,LEN,slouch,rollFault,footShadows,toe,startFault};
export const X=V(1,0,0),Y=V(0,1,0);
export const start=o=>start0({follow:0,secondary:[],...o});
export const dbPut=(db,ks=['L','R'])=>ks.forEach((k,i)=>along(db[i],out[k].G,out[k].k));
// ---- shrugs. dip = bent knees 0..1, lean = trunk to the side (deg), one = only the left shoulder lifts
export function shr(r,arm,m,{x=1.35,yaw=8,pitch=2,e=[-6,19],p=[0,0],dip=0,lean=0,one=0,roll=0,slk=1,pel=null,leg,z=0,thumb}={}){const q=1-m.set,sl=slouch(q*slk),H=pel?pel.clone():dip?hip(22*dip,44*dip).add(V(0,-.14,z)):V(0,8.55,z);const c={e:lerp(...e,r)-3*q,p:lerp(...p,r)+sl.p+26*roll};
 pose({thumb,pelvis:H,pitch:pitch+sl.pitch+20*dip,side:-lean,spine:sl.spine+7*Math.max(0,roll),neck:sl.neck+4*roll-6*dip,head:-1+sl.head,clav:one?{L:c,R:{e:e[0]-3*q,p:sl.p}}:c,arm,leg:leg||((h,s)=>({A:V(x*s,.71,z),pole:V(.12*s,0,1),foot:rot(Y,yaw*s)}))})}
// two reps heaved up from bent knees (f = knee bend), then a strict one
export const heaveFault=u=>{if(u<.54){const v=(u%.27)/.27,b=ss(0,.05,u)*(1-ss(.46,.54,u));return v<.32?[0,b,ss(0,.32,v)]:v<.56?[0,b,1]:v<.72?[.75*ss(.56,.72,v),b,1-ss(.56,.70,v)]:v<.80?[.75,b,0]:[.75*(1-ss(.80,1,v)),b,0]}return u<.71?[ss(.55,.71,u),0,0]:u<.76?[1,0,0]:[1-ss(.76,.98,u),0,0]};
// straight arms hanging to the point x,z; w bends them (elbows out and back) and lifts the hand by up
export const hangArm=(S,s,x,z,{k=V(-s,0,0),w=0,up=1.4,out_=.9,pole=[.3,0,-1]}={})=>({G:V(x*s,drop(S,x*s,z)+up*w,z),k,pole:V((pole[0]+out_*w)*s,pole[1],pole[2])});
// ---- walking on the spot, six small steps. arm(S,s,{m,h,r}), bad(b,r) -> body changes, place({m,r})
export function march({arm,place,bad=()=>({}),n=6,h1=1,e=-3,...o}){const t0=.1,t1=4.55,d=(t1-t0)/n,x=1.0,phase=t=>t<=t0||t>=t1?0:(t-t0)/(t1-t0);
 start({primary:'traps',samples:[0,.083,.25,.4],views:[0,.083,.25],phase,...o,fault:{phase:u=>u>=.99?[0,0,0]:[u,ss(.04,.16,u)*(1-ss(.52,.70,u)),1],...o.fault},update(r,m){const b=m.bad,q=1-m.set,u=r*n,i=clamp(Math.floor(u),0,n-1),k=clamp(u-i),l=u>0&&u<n?Math.sin(Math.PI*ss(0,1,k)):0,sw=i%2?-1:1,env=ss(0,.6,u)*(1-ss(n-.6,n,u)),f=bad(b,r),h=q>0?(1-ss(.05,.92,m.set))*h1:0,c={m,h,r};
  pose({pelvis:V(-.16*Math.sin(Math.PI*clamp(u,0,n))*env+(f.hx||0),8.52-.05*l-3.5*h,-2.5*h+(f.z||0)),pitch:1+46*h+(f.p||0),spine:2+8*h+(f.sp||0),side:f.side||0,twist:f.tw||0,neck:-10*h+(f.nk||0),head:-10*h,clav:{e:e+(f.ce||0),p:f.cp||0},
   leg:(H,s)=>{const a=s===sw?l:0,g=a*(1-k*.75);return {A:V(x*s,.71+1.15*a,.85*a),foot:rot(Y,6*s).multiply(rot(X,20*g)),pole:V(.12*s,0,1)}},arm:(S,s)=>arm(S,s,c)});footShadows();place(c)}})}
