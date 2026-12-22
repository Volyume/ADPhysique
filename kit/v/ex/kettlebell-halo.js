import * as F from './_k_ballistic.js';
const {kbell,go,body,ST,out,V,X,Y,rot,lerp,ss,clamp,D,thumbWrap,keys,faultSeq}=F;
const b=kbell({r:.84,hw:.5}),turn=t=>keys(t,[[0,0],[.12,0],[2.25,360],[2.45,360],[4.58,0],[4.7,0]]);
// a = place on the circle: 0 in front, 90 the figure's left, 180 behind the head. The hands hold the two horns, the ball stays up
go({cam2:[-32,8,-10],setup:{cam:[20,8,30]},fault:{red:['lower_back'],cam:[33,7,-9],phase:faultSeq([[0,1.18,1.7,0,1],[1.18,1.185,1.2,1,1],[1.185,1.19,.9,1,0],[1.19,2.35,1.6]])},primary:'front_delts',secondary:['abs','traps'],cam:[20,8,30],vt:[0,.75,1.18],update(t,m={set:1,bad:0}){const sq=1-m.set,bd=m.bad,deg=turn(t),ad=deg>180?360-deg:deg,a=deg*D,over=Math.exp(-(((ad-122)/34)**2)),sn=Math.sin(a),cs=Math.cos(a),up=ss(0,1,(1-cs)/1.0),bk=clamp(-cs);
 const C=V(2.15*sn,lerp(13.3,15.1,up)+1.0*sn*sn+1.85*Math.exp(-(((ad-116)/29)**2))+.35*bk,lerp(.6+2.15*cs,.6+2.75*cs,bk)),dz=-1.15*bd;C.y-=2.6*sq+.55*bd;C.z+=.05*sq+dz;const h=V(1,0,0).applyQuaternion(rot(Y,52*sn)),d=V(-.12*sn,1,lerp(.12,-.45,(1-cs)/2)).normalize(),hh=h.clone().addScaledVector(d,-h.dot(d)).normalize(),n=hh.clone().cross(d).normalize();
 const q={...ST,nk:11*over+10*sq,hd:9*over+6*sq,sp:14*sq-36*bd,pt:1+8*bd,hx:0,th:1-7*bd,sh:3*bd};for(const s of 'LR')Object.assign(q,{[s+'.ce']:7*up+7*over,[s+'.cp']:4*(1-bk)});
 body(q,{x:1.5,yaw:10,arm:(S,s)=>{const G=C.clone().addScaledVector(hh,.56*s).addScaledVector(d,.42),far=clamp(-sn*s),near=clamp(sn*s);
   const pole=V(s*(.7+.5*bk)*(1-.7*far),lerp(-1,.3,up)+1.0*bk+.9*far*bk+1.6*far*over,lerp(.1,.45,up)+1.5*far);return {G,k:d.clone(),pole,curl:1}}});
 const kd=out.L.k.clone().add(out.R.k).normalize().lerp(d,.5);b.place(C,hh,kd.lerp(d,1))}});
