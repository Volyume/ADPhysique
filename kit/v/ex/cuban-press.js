import {start,pose,V,D,lerp,ss,fk,dir,stand,pairDB,reachY} from './_wF.js';
const db=pairDB();
// value 0 .. .5 forearms rotate up, .5 .. 1 press
const cyc=(t,k=1)=>{t/=k;return t<.1?0:t<1.3?.5*ss(.1,1.3,t):t<2.1?.5+.5*ss(1.3,2.1,t):t<2.4?1:t<3.2?1-.5*ss(2.4,3.2,t):t<4.5?.5-.5*ss(3.2,4.5,t):0};
start({secondary:['side_delts','rear_delts'],cam:[18,6,33],cam2:[-29,7,21],setup:{cam:[-23,5,29]},phase:t=>cyc(t),samples:[0,.25,.5,.75,1],fault:{red:['shoulders','traps'],cam:[20,5,32],phase:u=>u<.05?[0,ss(0,.05,u),1]:u<.40?[cyc((u-.05)/.35*4.7),1,1]:u<.46?[0,1-ss(.40,.46,u),1]:[cyc((u-.46)/.54*4.7),0,0]},update(r,M){const x=M.bad,j=1-M.set,a=Math.min(1,r*2),p=Math.max(0,r*2-1),m=Math.sin(Math.PI*a);
 pose({pelvis:V(0,8.55-.25*x*m,.25*x*m),pitch:1+5*x*m-6*x*p,spine:12*j-6*x*p,neck:7*j,clav:{e:lerp(3,17,p)+13*x*Math.max(m,1-a)*(1-p)-3*j,p:0},leg:stand(1.45),
  arm:(S,s)=>{const el=lerp(90-34*x*Math.sin(Math.PI*Math.min(1,a*.9)),4,j)*D,b=lerp(4,176,a)*D,u=V(s*Math.sin(el)*.975,-Math.cos(el),.22),f=V(-s*(.06+.16*x*m),-Math.cos(b),Math.sin(b)*(1-.35*x));
   const o=fk(S,s,{u:u.lerp(V(s*.12,-1,.05),j),fa:f.lerp(V(s*.04,-1,.22),j),g:180});if(p>0){o.G.lerp(V(2.75*s,S.y+reachY(.58,.05-S.z),.05),p);o.f=null;o.gr=undefined;o.gp=undefined;o.pole=o.pole.normalize().lerp(V(s,-.4,.4),p)}return o}});db()}});
