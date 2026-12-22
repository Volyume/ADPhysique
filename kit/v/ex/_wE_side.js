import {start,pose,V,D,rot,X,Y,Z,lerp,ss,clamp,keys,toe,slouch,stepK,leftRight,footShadows,liveFeet,DIM,M0,sm} from './_wE.js';
const LEG=7.9;
// weight goes over one foot, the other leg stays straight. x = foot spacing, hy = hip height at the bottom, up = straight leg turns onto its heel with the toes up, st = stands with the feet at x0 and steps out first
export function sideSquat(r,{x=4.7,hy=3.0,hz=-1.5,hx=1.05,p=26,up=0,x0=null,yaw=14,arm,m=M0,flt='heel'}={}){const g=r<0?-1:1,a=Math.abs(r),b=m.bad,q=1-m.set,sl=slouch(q);
 const w0=x0??x,h=x0!=null?sm(0,.6,a):1,k=x0!=null?ss(.12,1,a):a,lift=x0!=null?Math.sin(Math.PI*h):0;
 // feet: a = working side, b = the leg that stays straight
 const fa=lerp(w0,x,h),y0=.71+Math.sqrt(LEG**2-(w0-.99)**2)-.02;
 const H=V(0,0,0);H.y=lerp(y0-.12*lift,hy,k*.35+.65*ss(0,1,k));H.z=lerp(0,hz,ss(0,.85,k));
 // hips move just far enough to keep the other leg straight
 const dy=H.y-.71,dz=H.z,tx=-w0+.99+Math.sqrt(Math.max(.1,(LEG-.02)**2-dy*dy-dz*dz)),xt=x0!=null?lerp(.32*lift*0,tx,ss(0,.5,a)):lerp(0,tx,ss(0,.22,a));H.x=Math.min(xt,lerp(0,fa-hx,1));
 if(q)H.y-=.05;const dyb=flt==='heel'?b:0;
 const F=s=>{if(s*g>0||a===0){const n=toe(V(fa*s,.71+(x0!=null?.75*lift:0),0),s,flt==='heel'?26*b:0,yaw*s);return {...n,pole:V((Math.sin((yaw+6)*D)-(flt==='cave'?.74*b:0))*s,.1,1)}}
  const e=up*ss(.15,.8,a),n=toe(V(w0*-g,.71,0),-g,flt==='straight'?30*b:0,yaw*-g);if(e>0){const f=rot(Y,-g*lerp(yaw,34,e)).multiply(rot(X,-62*e)),hl=V(0,-.71,-.55),c=V(w0*-g,.71,0).add(hl.clone().applyQuaternion(rot(Y,-g*yaw)));return {A:c.sub(hl.applyQuaternion(f)),foot:f,pole:V(-g*.45,.55*e+.1,1)}}return {...n,pole:V(-g*.25,.1,1)}};
 let f=F;if(q&&x0==null){f=s=>{const o=F(s),u=stepK(m.set,s,[[.1,.5],[.5,.9]],.35);o.A.x=s*lerp(1.3,w0,u.k);o.A.y+=u.y;return o};const c=(s)=>stepK(m.set,s,[[.1,.5],[.5,.9]],.35).k;const w=(lerp(1.3,w0,c(1))+lerp(1.3,w0,c(-1)))/2;H.x=(lerp(1.3,w0,c(1))-lerp(1.3,w0,c(-1)))/2;H.y=.71+Math.sqrt(LEG**2-(w-.99+Math.abs(H.x))**2)-.05}
 H.x*=q&&x0==null?1:g;const P=lerp(2,p,ss(0,.8,k));
 pose({pelvis:H,pitch:P+sl.pitch+(flt==='heel'?8*b:0),roll:g*(-5)*k,side:g*6*k,spine:sl.spine+4*k,neck:-P*.3+sl.neck,head:-P*.15+sl.head,clav:{p:8+sl.p},arm:arm(H,P),leg:(h_,s)=>f(s)});footShadows();return H}
// one rep to the left, one to the right
export const lr=t=>leftRight(t,'lower');
