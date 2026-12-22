import {start,pose,V,D,lerp,rot,tower,pulley,link,box,add,rod,steel,chrome,dark,out,DIM,dhandle} from './_b_pull.js';
const X=-6.2,tw=tower({z:0,h:17,travel:4.6});tw.position.set(X,0,.3);tw.rotation.y=Math.PI/2;
const P=V(X+1.15,1.25,2.4);pulley(P,V(0,0,1));add(box(.9,.9,.5),steel,V(X+.75,1.25,1.9));add(box(3,.5,5.4),steel,V(X+.7,.26,.6));add(box(.5,.5,2.2),steel,V(X+.35,1.25,1.4));
rod(V(X+.9,9.4,-1.3),V(X+.9,12.4,-1.3),.17,chrome);for(const y of [9.4,12.4])rod(V(X,y,-1.3),V(X+.9,y,-1.3),.12,chrome);
const h=dhandle(),c=link(.06,dark);
start({primary:'side_delts',secondary:[],cam:[9,5,38],cam2:[-24,4,-32],setup:{cam:[9,5,38]},fault:{red:['traps']},rects:[[X+.7,.6,3,5.4]],update(r,m){const b=m.bad,q=1-m.set;const th=(lerp(8,86,r)-20*q+7*b)*D;
 pose({pelvis:V(0,8.55,0),side:7*b,spine:24*q,neck:12*q,clav:{L:{e:lerp(-1,3,r)+23*b,p:6*q},R:{e:0,p:2}},
  arm:(S,s)=>{if(s<0)return {G:V(X+.9,10.9,-1.3),k:V(0,1,0),pole:V(-.2,-1,-.5)};
   const u=V(Math.sin(th),-Math.cos(th),lerp(.24,.2,r)+.2*q),f=V(u.x,u.y,lerp(.44,.36,r)+.25*q).normalize(),E=S.clone().addScaledVector(u.normalize(),DIM.LUP),W=E.clone().addScaledVector(f,DIM.LF);
   const k=V(0,0,1).addScaledVector(f,-f.z).normalize(),pm=f.clone().cross(k);return {G:W.addScaledVector(f,DIM.GR).addScaledVector(pm,DIM.GP),f,k,pole:V(.2,0,-1)}},
  leg:(H,s)=>({A:V(1.4*s,.71,0),pole:V(.1*s,0,1)})});
 const o=out.L,e=h.put(o.G,o.k,P.clone().sub(o.G));c.set(e,P.clone().add(V(.35,.2,0)));tw.set(r)}});
