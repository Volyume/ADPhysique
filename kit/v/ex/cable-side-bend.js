import {start,pose,V,D,lerp,out,link,dark,handOnHip} from './_wJ.js';
import {fk,dir,stand,hang,mixA,vSlouch,dhandle} from './_e_arms.js';
import {sideStation} from './_j_arms_core.js';
import {tower,pulley} from '../kit.js';
// low pulley on the figure's right, handle in the near hand. bends away from it, then comes back slowly
const st=sideStation(tower,pulley,1.35,1.55,2.0,-8.2,0),c=link(.06,dark),h=dhandle(dark);
start({primary:'abs',secondary:[],cam:[7,5,35],cam2:[-21,7,-27],setup:{cam:[7,5,35]},follow:0,fault:{red:['lower_back','shoulders'],cam:[18,9,30]},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set,H=V(lerp(0,-.35,r)+.25*r*b,8.5,0),Z=vSlouch({pelvis:H,clav:{e:-3}},q);
 pose({...Z,yaw:12*b,twist:40*b,pitch:12*b,roll:lerp(0,-5,r)*(1-b),side:lerp(5*q,-33,r)*(1-.55*b),neck:(Z.neck||0),thumb:{L:.4},leg:stand(1.6),arm:(S,s)=>s>0?mixA(handOnHip(H,s,12*b),hang(S,s),q):fk(S,s,{u:dir(s,2+22*b,lerp(.24,.42,r)-.1*b),fa:dir(s,10+20*b,lerp(.20,.40,r)-.1*b),g:90})});
 const e=h.set(out.R.G,out.R.k,st.P);c.set(e,st.exit(e));st.tw.set(r)}});
