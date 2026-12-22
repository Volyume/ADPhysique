// group wK: hamstring curls and raises, one-leg hinges, calf and tibialis work
import {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,box,add,rod,link,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi,keys,side,relaxed,at,dirOf,LEN,footShadows,stepK,liveFeet,slouch,M0,group,bx,pad,cyl,fk,bandM,X,Y,landmine,strapM} from './_wC.js';
import {tower,pulley} from '../kit.js';
export {start,pose,V,Q,D,lerp,ss,clamp,rot,barbell,dumbbell,along,box,add,rod,link,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,B,bi,keys,side,relaxed,at,dirOf,LEN,footShadows,stepK,liveFeet,slouch,M0,group,bx,pad,cyl,fk,bandM,X,Y,landmine,strapM,tower,pulley};
import {pose as poseT} from './_e_arms.js';
export {poseT};
export const LS=DIM.LS,LT=DIM.LT,rx=a=>rot(X,a);
export const win=(q,a,b)=>q>0?ss(a,b,1-q):1;
export const kneeDir=(t,s)=>t.clone().normalize().add(s.clone().normalize());
// arms folded over the chest
export const crossed=(S,s)=>{const f=V(-.72*s,.62,-.12).normalize(),pm=V(0,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);return {G:at(V(-1.15*s,5.45,s>0?1.72:1.22)),f:dirOf(f),k:dirOf(k),pole:dirOf(V(.55*s,-1,.45)),curl:.2}};
// two reps where the weight is let go on the way back, then one slow rep
export const letGo=u=>{const b=ss(.08,.15,u)*(1-ss(.46,.53,u));if(u<.15)return [ss(0,.15,u),b,1];if(u<.21)return [1-((u-.15)/.06)**2,b,1];if(u<.25)return [.09*Math.sin(Math.PI*(u-.21)/.04),b,1];if(u<.37)return [ss(.25,.37,u),b,1];if(u<.43)return [1-((u-.37)/.06)**2,b,1];if(u<.47)return [.09*Math.sin(Math.PI*(u-.43)/.04),b,1];if(u<.53)return [0,b,1];return [u<.67?ss(.53,.67,u):u<.70?1:1-ss(.70,.985,u),0,0]};
// ---------- hinge on the left leg, right leg reaching back. flt 'round' or 'open' (hip of the free leg turns up)
export const PX=-.72;
export function oneLeg(r,m,{th=[3,31],sh=[2,4],pt=[1,80],qa=[9,80],arm,flt='round',round=52,keep=.62,clav={e:-3},thumb={L:0,R:1}}={}){const w=m.bad,rd=flt==='round'?w:0,op=flt==='open'?w:0,q1=1-m.set,k=ss(.15,.95,m.set);
 const a=lerp(...th,r)*D,b=lerp(...sh,r)*D,K=V(0,.71+LS*Math.cos(b),LS*Math.sin(b)),H=V(PX,K.y+LT*Math.cos(a)-.02+.1*op,K.z-LT*Math.sin(a)),p=lerp(...pt,r),q=lerp(...qa,r)-24*rd,flex=lerp(7.72,7.8,r);
 poseT({thumb,pelvis:H,roll:-38*op,pitch:p*(1-(1-keep)*rd)-3*q1,spine:round*rd+18*q1,neck:-p*.12+10*rd+10*q1,head:-p*.10+6*rd+5*q1,clav,arm,
  leg:(h,s)=>{if(s>0)return {A:V(.27,.71,0),pole:V(.08,0,1),foot:rot(Y,4)};const o={A:h.clone().add(V(-.05,-Math.cos(q*D),-Math.sin(q*D)).multiplyScalar(flex)),pole:V(-.05,-Math.sin(q*D),Math.cos(q*D)),foot:rx(lerp(24,98,r)-20*rd)};
   return q1>0?{A:o.A.lerp(V(-1.75,.71,-.1),1-k).add(V(0,.25*Math.sin(Math.PI*k),0)),pole:o.pole.lerp(V(-.1,0,1),1-k),foot:o.foot.slerp(rot(Y,-5),1-k)}:o}});footShadows()}
export const reachTo=(S,x,z,L=LEN)=>S.y-Math.sqrt(Math.max(.01,L*L-(S.x-x)**2-(S.z-z)**2));
// ---------- hinge on two legs with more room for mistakes: round (deg), prot (shoulders forward), sq (deg of extra knee bend), back (hips drift away from the load)
export function hingeK(r,{th=[2,33],sh=[1,4],pt=[0,68],gx=2.35,x=1.35,yaw=6,pole=.12,m=M0,round=0,keep=1,prot=0,sq=0,away=0,pz=null,arm=null,zf=null,kd=null,clear=0,clav=null,dy=0,setP=1}={}){const w=m.bad,q=1-m.set,wr=w*r;
 const a=(lerp(...th,r)+sq*wr+4*away*wr)*D,b=(lerp(...sh,r)+.62*sq*wr-9*away*wr)*D,K=V(0,.71+LS*Math.cos(b),LS*Math.sin(b)),H=V(0,K.y+LT*Math.cos(a)-.03+dy,K.z-LT*Math.sin(a)),p=lerp(...pt,r);let gz=0,gy=0;
 poseT({pelvis:H,pitch:p*(1-(1-keep)*w)-.55*sq*wr-4*q*setP,spine:round*w+24*q*setP,neck:-p*.12+.2*round*w+12*q*setP,head:-p*.10+.12*round*w+6*q*setP,clav:clav||{e:-3+.35*prot*w,p:prot*w+8*q*setP},
  arm:arm||((S,s)=>{const L=LEN-.01,dx=gx-Math.abs(S.x);gz=1.2;for(let i=0;i<5;i++){gy=S.y-Math.sqrt(L*L-(S.z-gz)**2-dx*dx);const t=clamp((gy-K.y)/(H.y-K.y));gz=zf?zf(gy):(gy>K.y?lerp(K.z+.98,H.z+1.28,t):lerp(.72,K.z+.94,clamp((gy-.71)/(K.y-.71))))+clear}return {G:V(gx*s,gy,gz),k:kd?kd(s):V(-s,0,0),pole:V(.3*s,0,-1)}}),
  leg:(h,s)=>({A:V(x*s,.71,0),pole:V(pole*s,0,1),foot:rot(Y,yaw*s)})});return V(0,gy,gz)}
// ---------- glute ham bench with the knees just behind the pad, shins level, feet on the plate
export const GK=5.6;
export function ghrBench(){const AZ=-LS+.02,HY=GK,pz=.12,fz=AZ-.71;
 for(const s of [1,-1]){pad(1.6,1.25,2.5,.95*s,HY-1.28,pz);bx(1.1,.2,2.0,steel,.95*s,HY-2.0,pz);bx(.6,HY-2.5,.7,steel,1.5*s,(HY-2.5)/2+.1,pz);bx(.6,.45,8.6,steel,1.5*s,.24,-2.7);bx(.45,HY+1.25,.6,steel,2.75*s,(HY+1.25)/2,AZ+.55);bx(1.6,.45,.7,steel,2.1*s,.24,AZ+.55);bx(.45,HY-.5,.6,steel,1.5*s,(HY-.5)/2,fz-.5)}
 bx(3.0,.45,.9,steel,0,HY-2.3,pz);bx(3.6,.45,.7,steel,0,.24,1.4);bx(3.6,.45,.7,steel,0,.24,-6.8);
 for(const [y,z] of [[HY+1.0,AZ+.62],[HY-1.0,AZ+.75]]){rod(V(-2.75,y,z),V(2.75,y,z),.15,steel);cyl(.42,4.2,vinyl(),scene,V(0,y,z))}
 bx(4.2,3.4,.3,steel,0,HY-.6,fz-.16);bx(3.8,3.0,.06,dark,0,HY-.6,fz-.01);
 return {rects:[[1.5,-2.7,.6,8.6],[-1.5,-2.7,.6,8.6],[0,1.4,3.6,.7],[0,-6.8,3.6,.7]],leg:(h,s)=>({A:V(1.0*s,HY,AZ),pole:V(.02*s,-1,1),foot:rx(90).multiply(rot(Y,4*s))})}}
export function ghr({flt='drop',...ex}={}){const G=ghrBench();
 start({primary:'hamstrings',secondary:['glutes'],first:'lower',cam:[29,7,-17],cam2:[31,6,11],setup:{cam:[31,6,11]},rects:G.rects,...ex,update(r,m){const b=m.bad,q=ss(.05,1,1-m.set),hp=flt==='hip'?b*r:0,a=lerp(1,82,r)-42*hp-34*q,H=V(0,GK,0).add(V(0,LT-.005,0).applyQuaternion(rx(a)));
  pose({pelvis:H,pitch:a+66*hp+40*q,spine:14*q+10*hp,neck:-a*.12+6*q,head:-a*.1,clav:{p:12},arm:crossed,leg:G.leg})}})}
// ---------- lying leg curl machine (copy of lyingCurl in _d_leg_machines) with one-leg option and free choice of the mistake
export function prone({single=false,flt='hip',...ex}={}){const top=4.7,H=V(0,top+1.0,0),K=V(0,H.y,-3.5);
 pad(2.7,.6,4.2,0,top-.3,-.75);const t=pad(2.7,.6,3.4,0,top-.42,2.95);t.rotation.x=5*D;
 bx(.7,.5,8,steel,0,top-.9,.6);for(const z of [-2.2,3.6]){bx(.6,top-1.1,.6,steel,0,(top-1.1)/2+.2,z);bx(3.8,.45,.7,steel,0,.24,z)}bx(.7,.45,6,steel,0,.24,.7);
 rod(V(0,top-.9,4.4),V(0,top-1.7,6.7),.2,steel);rod(V(-1.6,top-1.7,6.7),V(1.6,top-1.7,6.7),.16,steel);for(const s of [1,-1])rod(V(1.6*s,top-1.75,6.7),V(1.6*s,top+.15,6.7),.17,dark);
 const sx=single?1:-1,g=group(K);if(single){cyl(.5,1.9,vinyl(),g,V(1.15,.95,-LS*.84));cyl(.13,3.1,chrome,g,V(1.45,.95,-LS*.84))}else{cyl(.5,3.9,vinyl(),g,V(-.1,.95,-LS*.84));cyl(.13,4.4,chrome,g,V(-.1,.95,-LS*.84))}
 const ax=2.45*sx;rod(V(ax,0,0),V(ax,.6,-LS*.84),.22,steel,g);rod(V(ax,.5,-LS*.84),V(ax,1.05,-LS*.84),.18,steel,g);cyl(.95,.22,dark,g,V(ax+.25*sx,0,0));cyl(.32,.9,chrome,g,V(ax+.2*sx,0,0));
 const TX=-4.9,tw=tower({x:TX,z:-1.2,h:9.4,w:3.4,travel:2.4,n:11});tw.rotation.y=Math.PI/2;
 if(single){bx(.4,K.y+.3,.6,steel,3.1,(K.y+.3)/2,-3.5);bx(.6,.45,2.2,steel,3.1,.24,-2.9);bx(3.4,.45,.6,steel,1.6,.24,-2.2)}
 bx(.4,K.y+.3,.6,steel,-3.1,(K.y+.3)/2,-3.5);bx(.6,.45,5.4,steel,-3.1,.24,-2.2);bx(3,.45,.6,steel,-1.6,.24,-2.2);if(single)rod(V(-3.1,K.y,-3.95),V(3.1,K.y,-3.95),.01,steel);
 start({primary:'hamstrings',secondary:[],cam:[27,17,-17],cam2:[31,12,12],setup:{cam:[31,12,12]},rects:[[0,-2.2,3.8,.7],[0,3.6,3.8,.7],[-4.9,-1.2,1.2,4.8],[-3.1,-2.2,.6,5.4],...(single?[[3.1,-2.9,.6,2.2]]:[])],...ex,update(r,m){const b=flt==='hip'?m.bad:0,q=1-m.set,ph=lerp(7,122,r)-16*b*r;g.rotation.x=ph*D;tw.set(r);const up=single?.66*b:1.25*b;
  pose({pelvis:V(single?-.25*b:0,H.y+up,H.z+.1*b),roll:single?-26*b:0,twist:single?26*b:0,pitch:93+(single?3:15)*b-6*q,spine:-34*q-2*b,neck:-22-6*b+8*q,head:-22-4*b+8*q,clav:{e:2},arm:(S,s)=>({G:V(1.6*s,top-.75,6.7),f:V(-.1*s,-.1,1),k:V(0,1,0),pole:V(.9*s,-.8,-.3)}),
   leg:(h,s)=>{const sg=single&&s<0,h0=b>0?V(h.x,single&&s>0?h.y:H.y,H.z):h,ps=sg?7:ph,k=V(1.1*s,(single&&s>0?lerp(H.y,h.y,.62):h0.y),h0.z-3.518),u=1-win(q,.3,.95),Q1=rx(90+ps-(sg?0:6)*u+(sg?-4:0));
    if(single&&b>0&&s>0)k.z=h.z-Math.sqrt(Math.max(1,LT*LT-(k.y-h.y)**2-(k.x-h.x)**2));
    return {A:k.clone().add(V(0,-LS,0).applyQuaternion(Q1)),pole:kneeDir(V(0,-1,0),V(0,0,1).applyQuaternion(Q1)),foot:Q1.clone().multiply(rx(lerp(25,5,sg?0:r)))}}})}})}
// thin tube through points, fixed in its parent
export const tubeP=(P,r,m,parent=scene)=>add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P,false,'catmullrom',.4),80,r,10),m,null,parent);
export const chestGroup=()=>{const g=group();g.follow=()=>{g.position.copy(at(V(0,0,0)));g.quaternion.copy(B[bi.spine01].R)};return g};
// strip of band from the feet over the shoulders: straight parts from the feet to the hands, a fixed loop over the traps behind the neck
export const shoulderBand=()=>{const g=chestGroup();tubeP([[1.55,5.0,1.62],[1.48,5.5,1.40],[1.32,6.08,.78],[1.16,6.42,.08],[.85,6.36,-.58],[0,6.22,-.86],[-.85,6.36,-.58],[-1.16,6.42,.08],[-1.32,6.08,.78],[-1.48,5.5,1.40],[-1.55,5.0,1.62]].map(p=>V(...p)),.13,bandM,g);return g};
