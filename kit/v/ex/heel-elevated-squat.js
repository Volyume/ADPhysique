import {start,V,lerp,sq,barbell,rackArm,barOnBack,add,THREE,dark,rot,X,D} from './_wC.js';
const W=14,bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});
// one long wedge under both feet: high at the heels, down to the floor at the toes
{const z0=-.95,z1=1.85,t=Math.tan(W*D),sh=new THREE.Shape();const zT=-1.85*Math.cos(W*D)+.71*Math.sin(W*D);const h=z=>(1.85*Math.cos(W*D)-.71*0+zT+1.85*Math.cos(W*D)*0-z)*t;
 const e=1.85*Math.cos(W*D)-.71*Math.sin(W*D)*0;const yTop=z=>Math.max(.02,(e-z)*t);sh.moveTo(z0,0);sh.lineTo(e,0);sh.lineTo(e,.04);sh.lineTo(z0,yTop(z0));sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:5.4,bevelEnabled:false});g.translate(0,0,-2.7);g.rotateY(-Math.PI/2);add(g,dark)}
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[30,5,19],cam2:[-27,5,25],setup:{cam:[30,5,19]},fault:{red:['lower_back','hips'],cam:[27,8,-21]},update(r,m){const b=m.bad;
 sq(r,{...m,set:1},{wedge:W,x:1.55,yaw:12,kp:.3,sh:[2,42],th:[4,97],barZ:[-.1,.55],dsh:-31*b,dth:-4*b,dy:-.6*(1-m.set),dp:8*(1-m.set),nk:-6*b,clav:{e:4,p:-10},arm:rackArm(3.8)});barOnBack(bar)}});
