import * as F from './_k_ballistic.js';
const {kbell,go,body,ST,out,V,D,ss,clamp,lerp,faultSeq,twice}=F;
const b=kbell({hw:.86}),P=2.28,t0=.07,w=360/P;                 // two trips round the waist
const ease=t=>{const T=2*P,u=clamp((t-t0)/T),k=.10,v=1/(1-k);return u<k?v*u*u/(2*k):u>1-k?1-v*(1-u)**2/(2*k):v*(u-k/2)}; // steady speed, soft start and stop
const at=(a,out_=0)=>{a*=D;return V((3.12+out_)*Math.sin(a),9.05-.7*Math.sin(a)**2+.35*out_,.03+(2.62+out_*.4)*Math.cos(a))};
// a runs 0 front, 90 left, 180 back, 270 right. Each hand has the ball on its own half and swings back empty
const free=u=>{const e=u*u*(3-2*u);return 180-180*e+(u*(1-u)*(1-u)-u*u*(1-u))*180};
go({phase:twice,cam2:[-27,8,22],setup:{cam:[17,8,32]},fault:{red:['hips','lower_back'],cam:[5,7,35],phase:faultSeq([[0,.5,1.0,0,1],[.5,1.95,2.6,1,1],[1.95,2.4,.7,1,0],[2.4,4.7,2.2]])},primary:'abs',secondary:['front_delts','forearms'],cam:[17,8,32],vt:[0,.7,1.25],update(t,m={set:1,bad:0}){const sq=1-m.set,bd=m.bad,a=90+720*ease(t),hx=1.25*bd*Math.sin(a*D),hz=.7*bd*Math.cos(a*D);
 const hand=s=>{let q=((s>0?a:a-180)%360+360)%360;const own=q<=180;const u=own?0:(q-180)/180;const an=own?q:free(u);const o=own?0:.45*Math.sin(Math.PI*u)**2;return {an,own,o,cu:own?1:1-.55*Math.sin(Math.PI*u)}};
 const H={1:hand(1),'-1':hand(-1)};
 body({...ST,sh:1+4*bd,nk:10*sq,hd:6*sq,sp:18*sq,th:1+5*bd-5*bd*Math.cos(a*D),hx,side:9*bd*Math.sin(a*D)},{x:1.5,yaw:10,arm:(S,s)=>{const h=H[s],r=h.an*D,p=at(h.an,h.o),off=.43*Math.abs(Math.cos(r))**3;const c=Math.cos(r),n=Math.sin(r);return {G:V(s*(p.x+off)+hx,p.y,p.z+hz),k:V(-c*s,0,n),pole:V(s*(.75),-.05,c>0?-1:-.25),curl:h.cu}}});
 const ma=((a%360)+360)%360,p=at(ma),r=ma*D;p.x+=hx;p.z+=hz;b.place(p,V(-Math.cos(r),0,Math.sin(r)),V(.10*Math.sin(r),-1,.08*Math.cos(r)))}});
