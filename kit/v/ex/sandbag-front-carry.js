import {walk,sandbag,chestF,V,D,rot,lerp,thumb,out,pose} from './_wD3.js';
const g=sandbag({r:1.3,l:4.1});const Z=(b)=>[lerp(4.75,3.5,b),lerp(2.25,2.55,b)];
// bear hug: bag upright on the chest, arms wrapped round it, one hand over the other wrist
walk({secondary:['back','forearms'],bad:b=>({p:13*b,sp:26*b,nk:-10*b,z:-.7*b}),
 arm:(S,s,m)=>{const c=chestF(),[y,z]=Z(m.bad),f=c.d(-s*.93,.10,.22).normalize(),pm=c.d(-s*.15,0,-1);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:c.p(-s*.05,y+(s>0?.42:-.42),z+1.42),f,k:thumb(f,pm,s),pole:c.d(s*1.0,-.75,-.1),curl:.32,gp:.18}},
 place:m=>{const c=chestF(),[y,z]=Z(m.bad);g.position.copy(c.p(0,y,z));g.quaternion.copy(c.R).multiply(rot(V(0,0,1),90))}});
