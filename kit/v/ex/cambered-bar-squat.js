import {start,V,D,lerp,sq,rackArm,backBar,at,group,rod,add,cyl,THREE,chrome,steel,plate,dark,seq,rot,X} from './_wI.js';
// bar with a deep camber: straight across the back, both ends drop down so the plates hang low and swing
const DR=3.4,g=group(),r0=.16,ball=p=>add(new THREE.SphereGeometry(r0,16,12),chrome,p,g);rod(V(-4.75,0,0),V(4.75,0,0),r0,chrome,g);
for(const s of [1,-1]){const a=V(4.75*s,0,0),b=V(4.95*s,-DR,0);ball(a);ball(b);rod(a,b,r0,chrome,g);rod(b,V(6.5*s,-DR,0),r0,chrome,g);cyl(.36,.16,steel,g,V(6.5*s,-DR,0));cyl(.26,3.1,chrome,g,V(8.05*s,-DR,0));let x=6.6;for(const [R,w] of [[2.25,.42],[2.25,.42]]){cyl(R,w,plate,g,V(s*(x+w/2),-DR,0));cyl(R*.86,w+.05,dark,g,V(s*(x+w/2),-DR,0));cyl(R*.34,w+.09,plate,g,V(s*(x+w/2),-DR,0));x+=w+.05}cyl(.34,.3,steel,g,V(s*(x+.17),-DR,0))}
// m.f carries the sway of the load in the mistake (-1..1)
const ph0=seq([[0,1,1.5],[1,.55,.6,0,1],[.55,.55,2.4,1,1],[.55,.55,.9,1,0],[.55,0,.9],[0,0,.15]]);
start({primary:'quads',secondary:['glutes','back'],first:'lower',cam:[24,5,28],cam2:[-29,6,15],setup:{cam:[24,5,28]},fault:{red:['lower_back'],cam:[29,7,-19],phase:u=>{const [r,b]=ph0(u);return [r,b,b>0?Math.cos((u-.32)*26):0]}},update(r,m){const b=m.bad,f=(m.f||0)*b,nat=2.5*Math.sin(2*Math.PI*r);
 sq(r,m,{x:1.85,yaw:18,sh:[1,33],th:[4,95],p:[4,21],dip:.6,dp:13*f+3*b,dz:-.5*f,spine:7*f,clav:{e:4,p:-10},arm:rackArm(3.8)});g.position.copy(at(V(0,backBar.y,backBar.z)));g.rotation.x=-(nat+17*f)*D}});
