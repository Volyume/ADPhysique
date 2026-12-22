import {start,pose,V} from '../kit.js';
export const E={primary:'chest',secondary:[],cam:[0,2,40],update(r){pose({pelvis:V(0,8.6,0),clav:{e:4},arm:(S,s)=>({G:S.clone().add(V(s*4.6,-3.4,.9)),k:V(0,.2,1),pole:V(0,-.3,-1)}),leg:(H,s)=>({A:V(1.6*s,.71,0),pole:V(.1*s,0,1)})})}};
start(E);window.setM=m=>{E.primary=m}