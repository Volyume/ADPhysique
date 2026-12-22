import {body,flat,go,twice,seq,faultSeq,kbell,hold,thumbWrap,headTurn,armOf,RACK,LEN,FREE,ST,T,t2r,redArm,sortK,track,twice as tw2} from './_k_ballistic.js';
import {pose,V,D,lerp,ss,clamp,rot,out,B,bi} from '../kit.js';
redArm(1);
const b=kbell({}),fy=-34,Y=V(0,1,0),x=1.95;
// channels: e bend under the bell, k arm locked over the shoulder, n loosened stance of the setup, s side press (mistake)
const K=track([[0,{e:0,k:0}],[.2,{e:0,k:0}],[1.75,{e:.86,k:1}],[1.95,{e:.86,k:1}],[2.95,{e:0,k:1}],[3.35,{e:0,k:1}],[4.25,{e:0,k:0}],[4.7,{e:0,k:0}]]);
go({primary:'front_delts',secondary:['abs','triceps','back'],cam:[22,6,30],cam2:[-29,7,19],setup:{cam:[22,5,30]},follow:0,phase:twice,times:[0,.6,1.0,1.4,1.85,2.4,3.1,3.8],fault:{red:['shoulders','triceps'],cam:[4,5,36],phase:faultSeq([[.2,1.35,1.7,0,1],[1.35,1.7,1.2,1,1],[1.7,1.75,1.4,1,0],[1.75,3.1,1.8],[3.1,4.3,1.2]])},
 update(t,m={set:1,bad:0}){const q=1-m.set,bd=m.bad,c=K(t),e=c.e*(1-.80*bd),k=c.k,ek=ss(0,1,e);
  const H=V(lerp(0,.95,e)+.35*bd*c.e,lerp(8.53,8.28,e)-.05*Math.sin(Math.PI*e),lerp(0,-1.5,e)),yaw=lerp(-10,-42,e);
  pose({pelvis:H,yaw,pitch:lerp(1,86,e),roll:lerp(0,24,ss(.1,1,e)),side:13*bd*c.e,twist:lerp(6,46,ss(.05,1,e)),spine:lerp(0,3,e)+16*q,neck:-6*e+9*q,head:-4*e,clav:{L:{e:lerp(1,9,k),p:-8*e},R:{e:0,p:12*e}},
   arm:(S,s)=>{if(s>0){const R=B[bi.spine01].R,a=RACK.a*D,rr=Math.sqrt((LEN*RACK.e)**2-(RACK.x-2.17)**2),o=V(RACK.x-2.17,-rr*Math.cos(a),rr*Math.sin(a)).applyQuaternion(R.clone().slerp(rot(Y,lerp(-4,-10,ek)),ek)),n=v=>V(...v).applyQuaternion(R).normalize(),G0=S.clone().add(o),G1=V(S.x+.05,S.y+Math.sqrt((LEN*.988)**2-.01),S.z);
     const G=G0.clone().lerp(G1,k);G.x+=.95*Math.sin(Math.PI*k);G.z+=.25*Math.sin(Math.PI*k)*(1-ek);const kk=n(RACK.k).lerp(V(-.8,0,-.6),ss(0,.6,k)).normalize(),pp=n([RACK.p[0]+.6*q,RACK.p[1],RACK.p[2]]).lerp(V(1,-.55*(1-k),.35),ss(0,.7,k)).normalize();return {G,k:kk,pole:pp}}
    const G=V(lerp(-2.95,-2.30,e),lerp(8.15,2.4,e),lerp(.75,2.55,ss(0,.8,e))),v=G.clone().sub(S),l=v.length();if(l>LEN)G.copy(S).addScaledVector(v,LEN/l);return {G,k:V(lerp(.2,.35,e),0,1),pole:V(-.6,.1,-.8),curl:lerp(.3,.12,e)}},
   leg:(h,s)=>({A:V(x*s,.71,0),foot:rot(Y,fy+(s>0?6:-4)),pole:V(Math.sin(fy*D),0,Math.cos(fy*D))})});
  thumbWrap('L');headTurn(lerp(0,70,ss(.08,.9,e)));hold(b,1,126)}});
