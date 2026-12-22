import {start,wide,barbell,V,out,DIM,thumb,lerp} from './_wE.js';
const bar=barbell({plates:[[2.0,.42]],half:9.4,grip:6.2});
// bar rests in the bend of both elbows, forearms up, fists in front of the chest
const arm=(S,s)=>{const u=V(.05*s,-.86,.55).normalize(),f=V(-.36*s,.90,.10).normalize(),E=S.clone().addScaledVector(u,DIM.LUP),k0=V(-s*.85,0,-.5),k=k0.addScaledVector(f,-k0.dot(f)).normalize(),pm=f.clone().cross(k).multiplyScalar(s);return {G:E.addScaledVector(f,DIM.LF+DIM.GR-.02).addScaledVector(pm,DIM.GP),f,k,pole:u}};
start({primary:'adductors',secondary:['quads','glutes'],first:'lower',cam:[14,6,33],cam2:[-29,7,18],setup:{cam:[14,6,33]},fault:{red:['knees'],cam:[4,5,36]},update(r,m){wide(r,{x:3.1,yaw:48,h0:[8.2,-.25],h1:[4.9,-1.05],p:[1,14],arm,clav:{p:6},m});
 const {S,E,W}=out.L,a=S.clone().sub(E).normalize().add(W.clone().sub(E).normalize()).normalize();bar.position.set(0,E.y+a.y*.52,E.z+a.z*.52)}});
