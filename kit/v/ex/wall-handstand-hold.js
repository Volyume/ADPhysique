import {startLive} from './_wF.js';
import {inv,kickUp,wall,wallLeg,breath,lerp} from './_wF3.js';
const W=2.9,fin=wallLeg(W);wall(W);
startLive({secondary:['triceps','abs'],cam:[29,4,-22],cam2:[-31,6,-14],setup:{cam:[30,5,-19]},rects:[[2.45,1.4,1.1,2],[-2.45,1.4,1.1,2],[0,W,10,.6]],phase:breath,fault:{red:['lower_back'],cam:[36,3,-6],phase:u=>u<.24?[0,u<.03?0:Math.min(1,(1-Math.cos(Math.PI*(u-.03)/.21))/2),1]:u<.52?[0,1,1]:u<.74?[0,(1+Math.cos(Math.PI*(u-.52)/.22))/2,1]:[Math.sin(Math.PI*(u-.74)/.26)**2,0,0]},
 update(r,M){const x=M.bad,u=M.set;if(u<1)return kickUp(u,{S1:[5.26,.12],p1:185,gx:2.45,turn:6,fin});
  inv({S0:[5.26+.07*r-.05*x,.12-.25*x],p:185+13*x,spine:-34*x,neck:-10*x,head:-6*x,clav:{e:16+4*r-6*x,p:2},leg:fin})}});
