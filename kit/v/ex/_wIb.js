// group wI: upright bikes. air = fan wheel and handles that move with the pedals; otherwise a heavy flywheel and a fixed bar
import {start,pose,V,D,X,Y,lerp,ss,clamp,rot,out,DIM,THREE,scene,add,box,rod,link,bx,pad,cyl,group,steel,dark,chrome,plate,vinyl} from './_wI.js';
import {cruise,armMix,win,onThigh} from './_wK2.js';
const CY=3.05,CR=1.7,HP=V(0,9.42,-2.95),TAU=2*Math.PI;
export function bike({air=false,turns=5,...e}){
 const run=cruise(.08,4.62,.10),P0=.12,rects=[[0,-4.6,4.6,.8],[0,air?7.2:6.4,4.6,.8],[0,1,.9,11]];
 // frame
 bx(4.6,.5,.8,steel,0,.26,-4.6);bx(4.6,.5,.8,steel,0,.26,air?7.2:6.4);bx(.75,.55,air?11.4:10.6,steel,0,.6,air?1.3:.9);
 rod(V(0,.7,-1.9),V(0,CY,0),.34,steel);rod(V(0,CY,0),V(0,.7,2.0),.3,steel);const S0=V(0,HP.y-1.0,HP.z-.15);rod(V(0,CY-.1,-.35),V(0,CY,0),.4,steel);rod(V(0,.8,-1.2),S0.clone().add(V(0,-1.6,.35)),.34,steel);rod(S0.clone().add(V(0,-2.6,.55)),S0.clone().add(V(0,-.35,.05)),.2,chrome);
 // saddle: broad at the back, narrow nose
 {const sh=new THREE.Shape();sh.moveTo(-1.15,-1.1);sh.bezierCurveTo(-1.3,-.2,-.5,.2,-.36,1.0);sh.bezierCurveTo(-.34,1.75,.34,1.75,.36,1.0);sh.bezierCurveTo(.5,.2,1.3,-.2,1.15,-1.1);sh.bezierCurveTo(.8,-1.45,-.8,-1.45,-1.15,-1.1);const g=new THREE.ExtrudeGeometry(sh,{depth:.3,bevelEnabled:true,bevelSize:.12,bevelThickness:.12,bevelSegments:4,curveSegments:16});g.rotateX(Math.PI/2);g.scale(1,1,1);const o=add(g,vinyl(),V(0,HP.y-.93,HP.z-.1));o.rotation.x=0}
 // cranks and pedals
 const ck=group(V(0,CY,0));cyl(.75,.2,dark,ck,V(.45,0,0));cyl(.24,1.7,chrome,ck,V(0,0,0));const PX=1.28,pd=[];for(const s of [1,-1]){const g=group(V(0,0,0),ck);rod(V(.82*s,0,0),V(.82*s,CR*s,0),.17,chrome,g);rod(V(.82*s,CR*s,0),V((PX+.5)*s,CR*s,0),.09,chrome,g);const p=group(V(0,0,0));bx(1.05,.24,1.0,dark,0,0,0,p);pd.push([s,p])}
 bx(.35,1.6,3.4,steel,.45,CY,1.6);   // chain guard
 // wheel
 const WC=air?V(0,3.95,5.0):V(0,2.95,4.9),wh=group(WC.clone());let lev=null;
 if(air){const Rw=3.0;for(const x of [.62,-.62]){const t=add(new THREE.TorusGeometry(Rw,.13,12,72),steel,V(x,WC.y,WC.z));t.rotation.y=Math.PI/2;for(const q of [.8,1.55,2.3]){const c=add(new THREE.TorusGeometry(q,.045,8,60),dark,V(x*1.08,WC.y,WC.z));c.rotation.y=Math.PI/2}for(let i=0;i<12;i++){const a=i/12*TAU;rod(V(x*1.06,WC.y+.35*Math.cos(a),WC.z+.35*Math.sin(a)),V(x*1.02,WC.y+Rw*Math.cos(a),WC.z+Rw*Math.sin(a)),.045,dark)}cyl(.42,.2,dark,scene,V(x*1.05,WC.y,WC.z))}
  for(let i=0;i<20;i++){const a=i/20*TAU;rod(V(.62,WC.y+Rw*Math.cos(a),WC.z+Rw*Math.sin(a)),V(-.62,WC.y+Rw*Math.cos(a),WC.z+Rw*Math.sin(a)),.05,steel)}
  for(let i=0;i<8;i++){const g=group(V(0,0,0),wh);g.rotation.x=i/8*TAU;bx(.85,1.5,.1,steel,0,1.85,0,g);rod(V(0,0,0),V(0,1.2,0),.07,steel,g)}
  for(const x of [.8,-.8]){bx(.25,3.6,.6,steel,x,2.2,WC.z);bx(.25,.6,.6,steel,x,.7,WC.z)}
  // swinging handles: turn about a shaft on the front post, pushed by a rod from the crank
  const PV=V(0,4.6,2.55);rod(V(0,.8,1.9),V(0,PV.y,PV.z),.3,steel);rod(V(0,PV.y,PV.z),V(0,11.2,4.1),.24,steel);rod(V(-1.75,PV.y,PV.z),V(1.75,PV.y,PV.z),.2,chrome);bx(2.2,1.5,.35,dark,0,11.7,4.2).rotation.x=-.35;
  lev=[1,-1].map(s=>{const g=group(V(1.72*s,PV.y,PV.z));add(new THREE.SphereGeometry(.27,16,12),dark,null,g);rod(V(0,-1.35,0),V(0,.0,0),.17,steel,g);rod(V(0,0,0),V(.35*s,5.4,.25),.19,steel,g);add(new THREE.SphereGeometry(.19,14,10),steel,V(.35*s,5.4,.25),g);rod(V(.35*s,5.4,.25),V(.42*s,8.15,-.15),.17,steel,g);rod(V(.375*s,6.4,.1),V(.42*s,8.2,-.16),.215,vinyl(),g);return {s,g,l:link(.1,chrome)}});
  lev.PV=PV}
 else{const c=(r,w,m)=>cyl(r,w,m,wh,V(0,0,0));c(2.55,.42,plate);c(2.3,.46,dark);c(.55,.75,chrome);for(let i=0;i<6;i++){const a=i/6*TAU,o=cyl(.42,.5,plate,wh,V(0,1.45*Math.cos(a),1.45*Math.sin(a)))}for(const x of [.55,-.55])rod(V(x,.8,5.6),V(x,WC.y,WC.z),.2,steel);
  rod(V(0,.8,3.0),V(0,7.4,2.6),.34,steel);rod(V(0,6.2,2.65),V(0,10.6,2.5),.2,chrome);bx(1.5,.35,.6,steel,0,10.65,2.6);rod(V(-1.9,10.75,2.8),V(1.9,10.75,2.8),.17,dark);for(const s of [1,-1]){add(new THREE.SphereGeometry(.17,14,10),dark,V(1.9*s,10.75,2.8));rod(V(1.9*s,10.75,2.8),V(2.0*s,10.95,4.6),.19,dark)}}
 const HG=s=>V(1.98*s,10.9,3.65);
 start({primary:'quads',secondary:['calves','glutes'],follow:0,phase:t=>run(t),samples:[0,.03,.06,.09],views:[0,.05,.1],...e,fault:{phase:u=>[u>=.985?0:u,ss(.08,.22,u)*(1-ss(.52,.66,u)),1],...e.fault},rects,update(r,m){const f=(r%1)*turns+P0,a=f*TAU,b=m.bad,q=1-m.set,rock=air?0:b*Math.sin(a),sl=air?b:0;ck.rotation.x=a;wh.rotation.x=a*2;
  const PD=s=>V(PX*s,CY+s*CR*Math.cos(a),s*CR*Math.sin(a)),tilt=s=>13+9*s*Math.sin(a-.9),FT=s=>{const p=PD(s),R=rot(Y,3*s).multiply(rot(X,tilt(s)));return {A:p.clone().add(V(0,.71+.13,-1.02).applyQuaternion(R)),foot:R,pole:V(.05*s,.4,1)}};
  if(lev)lev.forEach(o=>{const z=PD(o.s).z;o.g.rotation.x=-.21*z/CR;o.g.updateMatrixWorld(true);const e_=V(0,-1.35,0).applyQuaternion(o.g.quaternion).add(o.g.position);e_.x=(1.72)*o.s;const c_=V(1.72*o.s,CY+o.s*.5*Math.cos(a),o.s*.5*Math.sin(a));o.l.set(c_.setX(.95*o.s),e_)});
  const H=HP.clone().add(V(.42*rock,-.12*Math.abs(rock),.25*sl)),pt=(air?21:31)+7*q*0-12*q+11*sl,hu=win(q,.3,.95);
  pose({pelvis:H,pitch:pt,roll:-10*rock,side:13*rock,twist:air?-6*Math.sin(a)*(1-q):0,spine:(air?6:7)+13*q+25*sl,neck:-pt*.45+(air?0:-3)+9*q+4*sl,head:-pt*.3+5*q+4*sl,clav:{e:1+3*sl,p:air?6:8},
   arm:(S,s)=>{let T;if(air){const o=lev[s>0?0:1],G=V(.40*s,7.35,-.03).applyQuaternion(o.g.quaternion).add(o.g.position),k=V(.04*s,1,-.12).applyQuaternion(o.g.quaternion);T={G,k,pole:V(.75*s,-1,-.35)}}else T={G:HG(s),k:V(-.05*s,.1,1),pole:V(.6*s,-1,-.4)};return q>0?armMix(hu,onThigh(9.6,-.1,1.4)(S,s),T,V(.5*s,.6,0),.6):T},
   leg:(h,s)=>FT(s)});pd.forEach(([s,p])=>{p.position.copy(PD(s));p.quaternion.copy(rot(X,tilt(s)))})}})}
