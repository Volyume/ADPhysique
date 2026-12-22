import {walk,barbell,V,DIM,dirOf,out,lerp} from './_wJ.js';
const bar=barbell({plates:[[2.0,.42]],half:9.0,grip:5.8});
// bar in the bend of both elbows, tight to the body, forearms up. mistake: the trunk leans forward over the bar
walk({secondary:['quads','back'],cam:[18,5,32],cam2:[-29,6,18],fault:{red:['upper_back','shoulders'],cam:[25,4,20]},bad:b=>({p:17*b,sp:16*b,nk:-9*b,z:-.9*b}),
 arm:(S,s,m)=>{const b=m.bad,d=v=>dirOf(v).normalize(),u=d(V(.05*s,-.87+.05*b,.52)),f=d(V(-.36*s,.90-.25*b,.14+.3*b)),E=S.clone().addScaledVector(u,DIM.LUP),k=d(V(-s*.85,0,-.5));k.addScaledVector(f,-k.dot(f)).normalize();const pm=f.clone().cross(k).multiplyScalar(s);return {G:E.addScaledVector(f,DIM.LF+DIM.GR-.02).addScaledVector(pm,DIM.GP),f,k,pole:u}},
 place:()=>{const {S,E,W}=out.L,a=S.clone().sub(E).normalize().add(W.clone().sub(E).normalize()).normalize();bar.position.set(0,E.y+a.y*.52,E.z+a.z*.52)}});
