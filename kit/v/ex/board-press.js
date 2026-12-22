import {closePress,onBench,barbell,box,add,rod,steel,dark,V,keepAmber,pausePh,VA,THREE,scene} from './_wL.js';
keepAmber({0:'.4'});
// two boards lie along the breastbone, the bar stops on them. mistake: bounced off the boards
const wood=new THREE.MeshStandardMaterial({color:'#8a7f6d',roughness:.85}),BT=7.72-.14,bd=new THREE.Group();scene.add(bd);bd.position.set(0,BT,-3.75);bd.rotation.x=.02;for(const i of [0,1])add(box(1.45,.37,3.7,.05),wood,V(0,-.19-.385*i,0),bd);
closePress({b:onBench(0),bar:barbell({plates:[[2.0,.45]],half:9.6}),gx:2.45,rk:[8.9,-7.6],G0:[2.6,8.0,-3.9],reps:1.15,phase:pausePh(1.4,1.05,1.0),cam:[25,9,21],cam2:[-22,20,21],setup:{cam:[-24,17,20]},mis:'none',fault:{red:['chest'],dim:0,cam:[27,8,18],phase:VA.bounce},top:()=>[11.3,-5.3],bot:()=>[7.72,-3.55],pole:[.6,-1,.8]});
