// single-leg calf raise on the left foot, right hand on a post for balance
import {start,pose,V,fk,post,along,out,dumbbell,relaxed} from './_i_legs.js';
import {calfStand,ball,toes,step} from './_d_leg_machines.js';
export function calf1({db=null,yP=1.4,cam=[25,6,-26],arm=relaxed}){const m=calfStand(yP,.99),R=step({y:yP,z0:-.3,d:2.6,w:3.6}),ps=post(-3.0,1.9,13.9),g=ps.grip(12.0),d=db?dumbbell():null;
 start({primary:'calves',secondary:[],cam,rects:[...R,...ps.rects],update(r){const P=m(r);toes(0,1);const a=-22+64*r;
  pose({...P,pelvis:P.pelvis.setX(-.62),arm:(S,s)=>s<0?g(S,s):arm(S,s),leg:(H,s)=>s>0?{...ball(V(.34,yP,0),a,3),pole:V(.05,0,1)}:fk(H,-1,6,72,2,14)});if(d)along(d,out.L.G,out.L.k)}})}
