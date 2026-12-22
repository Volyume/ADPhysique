import {redSide,liveFeet,start,V,ss,pose,lift,flatHand,bodyShadow,legMix,fk,win,twice,leftRight,lerp} from './_wE.js';
redSide(1);start({primary:'glutes',secondary:['hamstrings','abs'],cam:[30,7,15],cam2:[-29,9,17],setup:{cam:[30,7,15]},follow:0,fault:{red:['hips','lower_back'],cam:[33,9,-4]},rects:bodyShadow,phase:twice(t=>leftRight(t,'lift')),samples:[-1,-.5,0,.5,1],views:[-1,0,1],update(r,m){const b=m.bad,q=1-m.set,up=win(q,.35,1),T=lift(up,{top:25}),g=r>=0?1:-1,a=Math.abs(r);T.H.y-=.75*b;T.H.x-=.10*a*g;
 pose({pelvis:T.H,pitch:T.p,roll:-19*b*g,twist:-19*b*g,spine:12*Math.min(q*2,1)*(1-up),neck:T.N.neck+14*(1-up),head:T.N.head+12*(1-up),arm:flatHand,
  leg:(h,s)=>{const P={A:V(1.3*s,.71,3.35),pole:V(.12*s,1,.25)};if(q>0)return legMix(s>0?win(q,.0,.25):win(q,.15,.42),s,{A:V(1.3*s,.71,5.0),pole:P.pole},P,.5);if(s!==g||a<1e-6)return P;
   const F=fk(h,s,203,98,2,8);F.pole=V(.06*s,1,-.55);return legMix(Math.min(a,.9999),s,P,F,.15)}});liveFeet(bodyShadow)}});
