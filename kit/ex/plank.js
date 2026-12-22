import {start,V,lerp,plank,DIM} from './_a_press.js';
import {pose,fk} from './_e_arms.js';
import {breath} from './_j_arms_core.js';
let E=null;
start({primary:'abs',secondary:[],cam:[26,.6,21],phase:breath,rects:[[2.1,6.5,1,3.8],[-2.1,6.5,1,3.8],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r){
 plank({toe:V(0,.12,-8.4),sh:3.1+.05*r,phi:62,neck:-10,head:-4,clav:{p:6},arm:(S,s)=>{const e=V(2.2*s,.5,4.95);return fk(S,s,{u:e.sub(S),fa:V(-.14*s,-.05,1),g:176,curl:.1})}})}});
