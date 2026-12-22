import {start,pose,V,X,D,rot,lerp,tower,pulley,link,box,add,rod,cyl,steel,dark,chrome,vinyl,chestF,THREE,scene,out,win,armMix,legMix,handsFwd} from './_f_glutes_core_neck.js';
const SY=4.6,HY=SY+.85,P=V(0,HY+1.9,-.05),W=3.0;
add(box(3.2,.6,3.6,.26),vinyl(),V(0,SY-.3,.6));add(box(.9,SY-.6,.9),steel,V(0,(SY-.6)/2+.2,.3));
const bk=add(box(2.9,3.0,.6,.24),vinyl(),V(0,HY+1.2,-1.45));add(box(.8,HY+2,.6),steel,V(0,(HY+2)/2+.2,-2.05));
for(const s of [1,-1]){add(box(.55,P.y,.7),steel,V((W+.75)*s,P.y/2+.1,P.z));cyl(.45,.5,dark,scene,V((W+.3)*s,P.y,P.z));add(box(.8,.42,3),steel,V((W+.75)*s,.24,P.z))}
add(box(W*2+1.5,.42,.7),steel,V(0,.24,-1.2));add(box(.8,.42,9.6),steel,V(0,.24,-.6));
const tw=tower({z:-5.4,h:14.5,travel:2.6});
rod(V(0,.5,3.9),V(0,2.0,3.9),.2,steel);rod(V(-2.7,2.0,3.9),V(2.7,2.0,3.9),.14,steel);cyl(.42,4.8,vinyl(),scene,V(0,2.0,3.9));   // shin roller keeps the hips still
const pad=add(box(3.3,1.15,.8,.3),vinyl()),bar=link(.15,steel),arm=[1,-1].map(()=>link(.22,steel)),grip=[1,-1].map(()=>link(.17,dark)),stem=[1,-1].map(()=>link(.13,steel));
const wh=cyl(.75,.18,dark,scene,V(-(W+.3),P.y,P.z)),c1=link(.06,dark);pulley(V(-(W+.3),1.0,-4.6));c1.set(V(-(W+.3),P.y,P.z-.75),V(-(W+.3),1.0,-4.2));
{const a=V(-(W+.3),1.0,-4.6),b=V(-.6,1.0,-4.4);pulley(b,V(0,1,0));add(box(.5,.5,.9),steel,V(-.6,.75,-4.8));link(.06,dark).set(a.clone().add(V(0,0,-.42)),b.clone().add(V(0,0,-.42)));add(box(.3,.8,.3),steel,V(a.x,.5,a.z));add(box(3.6,.36,.4),steel,V(-1.7,.2,-4.6))}
start({primary:'abs',secondary:[],cam:[17,4,32],cam2:[-29,6,16],setup:{cam:[17,4,32]},fault:{red:['neck'],cam:[29,5,18]},rects:[...tw.rects,[0,-.6,.8,9.6],[W+.75,0,.8,3],[-W-.75,0,.8,3]],update(r,m){
 const b=m.bad,q=1-m.set,hu=win(q,.4,1),sp=lerp(0,46,r)-34*b*r;let c;const hx=2.45;
 pose({pelvis:V(0,HY,0),pitch:lerp(0,4,r),spine:sp,neck:lerp(2,4,r)+34*b+12*q,head:2+22*b+10*q,clav:{p:8},arm:(S,s)=>{c=chestF();return armMix(hu,handsFwd(HY+1.05,2.0)(S,s),{G:c.p(hx*s,5.15,2.55),k:c.d(0,1,.1),f:c.d(-s*.12,.1,1),pole:c.d(s*.7,-1,-.2),curl:1},V(1.1*s,0,.4))},
  leg:(h,s)=>legMix(s>0?win(q,.05,.4):win(q,.3,.65),s,{A:V(1.5*s,.71,1.7),pole:V(.1*s,1,.8)},{A:V(1.35*s,1.05,2.95),pole:V(.1*s,1,.8)},.25)});
 pad.position.copy(c.p(0,5.05,1.83));pad.quaternion.copy(c.R);
 bar.set(c.p(-W,4.55,2.3),c.p(W,4.55,2.3));[1,-1].forEach((s,i)=>{arm[i].set(V(W*s,P.y,P.z),c.p(W*s,4.55,2.3));const lo=c.p(hx*s,4.55,2.45),hi=c.p(hx*s,5.75,2.6);grip[i].set(lo,hi);stem[i].set(c.p(1.0*s,4.9,2.1),c.p(1.0*s,4.55,2.3))});tw.set(r)}});
