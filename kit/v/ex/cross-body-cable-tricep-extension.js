import {start,V,D,lerp,ss,pose,dir,fk,hang,stand,out,redSide,handles,DIM,VA,tower,pulley} from './_wL.js';
import {sideStation} from './_j_arms_core.js';
import {handOnHip} from './_f_glutes_core_neck.js';
redSide(1);
// high pulley at the right side, left arm works: from the opposite shoulder down and across to the outside of the left hip
const st=sideStation(tower,pulley,15.6,3.7,3.6,-7.2,.6),h=handles(()=>st.exit(out.L.G),['L']),A=V(-.80,.38,.47).normalize(),B=V(.06,-.97,.20).normalize(),w=A.angleTo(B),H=V(0,8.5,0);
const arc=t=>A.clone().multiplyScalar(Math.sin((1-t)*w)/Math.sin(w)).addScaledVector(B,Math.sin(t*w)/Math.sin(w));
start({primary:'triceps',secondary:[],first:'lift',cam:[33,8,-9],cam2:[13,6,32],setup:{cam:[13,6,32]},follow:0,fault:{red:['elbows','shoulders'],cam:[8,6,34]},rects:st.rects,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:H,pitch:4-3*j,spine:7*j,neck:0,clav:{e:-2,p:2},thumb:{R:0},leg:stand(1.45),arm:(S,s)=>{if(s<0)return handOnHip(H,s,4);const f=arc(r),u=dir(s,lerp(14,4,r)+4*x,lerp(.07,.17,r)+.56*x);if(x)f.add(V(-.30*x,.25*x,.15*x)).normalize();const k=V(.35,.8,-.35).lerp(V(-.75,.1,.65),r);k.addScaledVector(f,-k.dot(f)).normalize();
  const pm=f.clone().cross(k),o={G:S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF+DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:u.clone().multiplyScalar(DIM.LUP).addScaledVector(f,-DIM.LF)};return VA.mix(o,{G:S.clone().add(V(-1.9,-1.1,3.6)),f:V(-.6,.35,.7),k:V(.3,.8,-.3),pole:V(.5,-1,-.3)},ss(0,1,j))}});h();st.tw.set(r)}});
