import {benchBar,barbell,VA,rod,add,V,THREE,chrome} from './_wB.js';
// the middle of the bar bows up over the chest, so the hands and the weight sit lower
const bar=barbell();bar.children[0].visible=false;const C=1.2,f=x=>{const a=(Math.abs(x)-1.6)/1.3;return a>=1?0:a<=0?C:C*(.5+.5*Math.cos(Math.PI*a))};
for(let i=0;i<44;i++){const x0=-6.6+i*.3,x1=x0+.3;rod(V(x0,f(x0),0),V(x1,f(x1),0),.14,chrome,bar);add(new THREE.SphereGeometry(.14,14,10),chrome,V(x1,f(x1),0),bar)}
benchBar(bar,{yb:6.0,zb:-4.05,topY:11.1,cam:[22,19,20],cam2:[-22,15,24],scam:[-25,17,22],fault:{red:['shoulders'],cam:[23,18,19],phase:VA.bounce}});
