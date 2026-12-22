import {rollout,add,V,THREE,scene,dark,vinyl} from './_wD.js';
const mt=new THREE.MeshStandardMaterial({color:'#57534b',roughness:1,envMapIntensity:.3}),sd=[1,-1].map(s=>{const g=new THREE.Group();scene.add(g);add(new THREE.CylinderGeometry(1.0,1.05,.12,48),mt,V(0,.06,0),g);add(new THREE.CylinderGeometry(.8,.8,.13,48),mt,V(0,.065,0),g);g.position.x=1.6*s;return g});
// flat hands on two floor sliders
rollout({R:.13,flat:1,hx:1.6,place:z=>sd.forEach(g=>g.position.z=z-.1),a:[2,50],p:[63,77],sp:[24,8],nk:[-24,-10],cam:[25,4,22],cam2:[-29,8,13],setup:{cam:[25,4,22]},fault:{red:['lower_back']},bad:b=>({a:7*b,p:15*b,sp:-44*b,nk:2*b})});
