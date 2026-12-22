import {walk,sandbag,chestF,V,D,rot,lerp,thumb} from './_wD3.js';
const g=sandbag({r:1.0,l:6.2}),Y=b=>lerp(4.5,3.0,b),Z=b=>lerp(2.02,2.25,b);
// bag lies in the elbow crooks, tight to the chest; forearms under it, hands together in front
walk({secondary:['back','biceps'],cam:[19,5,32],bad:b=>({p:12*b,sp:22*b,nk:-9*b,z:-.6*b}),
 arm:(S,s,m)=>{const c=chestF(),b=m.bad,y=Y(b),z=Z(b),f=c.d(-s*.30,lerp(.75,.55,b),.62).normalize(),pm=c.d(-s*.5,.2,-.8);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:c.p(s*.42,y+lerp(.55,.5,b),z+1.72),f,k:thumb(f,pm,s),pole:c.d(s*.25,-1,-.12),curl:.9}},
 place:m=>{const c=chestF();g.position.copy(c.p(0,Y(m.bad),Z(m.bad)));g.quaternion.copy(c.R)}});
