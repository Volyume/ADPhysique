import {march,V,D,lerp,rot,add,THREE,scene,steel,dark,out} from './_wN.js';
import {chestF,thumb} from './_wD3.js';
// slim steel keg hugged upright on the chest. mistake: the keg drifts away, the lifter leans back against it
const R=1.28,H=2.3,g=new THREE.Group();scene.add(g);{const P=[[0,-H+.25],[R*.82,-H+.25],[R*.86,-H],[R*.96,-H],[R*.97,-H+.5],[R,-H+.62],[R,-.75],[R*1.045,-.62],[R,-.49],[R,.49],[R*1.045,.62],[R,.75],[R,H-.62],[R*.97,H-.5],[R*.96,H],[R*.86,H],[R*.82,H-.3],[0,H-.25]].map(p=>new THREE.Vector2(...p));add(new THREE.LatheGeometry(P,72),steel,null,g);add(new THREE.CylinderGeometry(.22,.26,.2,24),dark,V(0,H-.2,0),g)}
const C=b=>[lerp(4.6,3.7,b),lerp(2.36,3.55,b)];
march({secondary:['forearms','abs'],h1:.62,e:-2,cam:[25,8,-25],cam2:[-22,6,29],setup:{cam:[27,7,22]},fault:{red:['lower_back'],cam:[33,6,-9]},bad:b=>({p:-9*b,sp:-8*b,z:.7*b,nk:8*b,cp:8*b}),
 arm:(S,s,{m})=>{const c=chestF(),b=m.bad,[y,z]=C(b),f=c.d(-s*lerp(.93,.25,b),.08,lerp(.24,.95,b)).normalize(),pm=c.d(-s*lerp(.15,1,b),0,lerp(-1,.1,b));pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:c.p(s*lerp(-.05,R+.14,b),y+(s>0?.42:-.42)*(1-b)-.3*b,z+lerp(R+.12,.25,b)),f,k:thumb(f,pm,s),pole:c.d(s,-.75,-.1),curl:.3,gp:.18}},
 place:({m})=>{const c=chestF(),[y,z]=C(m.bad);g.position.copy(c.p(0,y,z));g.quaternion.copy(c.R)}});
