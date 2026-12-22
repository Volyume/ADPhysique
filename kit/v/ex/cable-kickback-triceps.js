import {tower,pulley,box,add,steel,dark,link,V,out,start,dhandle,redSide,lerp} from './_wL.js';
import {kick} from './_e_arms.js';
// low pulley in front of the lifter (the cable has to pull the hand forward and down for the triceps to work)
const X=2.7,tw=tower({x:X,z:10.4,h:15,travel:3.0}),P=V(X,1.35,8.7),h=dhandle(),c=link(.06,dark);pulley(P);add(box(.6,.4,1.9),steel,V(X,.75,9.5));redSide(1);
start({primary:'triceps',secondary:[],cam:[33,11,-2],cam2:[25,10,-23],setup:{cam:[33,11,-2]},follow:0,fault:{red:['elbows','shoulders'],cam:[34,9,-4]},rects:tw.rects,update(r,m){const b=m.bad;kick(r,{q:1-m.set,du:62*b,df:22*b});const p=P.clone().add(V(0,.42,-.05));c.set(h.set(out.L.G,out.L.k,p),p);tw.set(r)}});
