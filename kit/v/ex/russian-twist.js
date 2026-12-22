import {twistSit,V} from './_wJ.js';
// feet lifted, hands together, fingertips to the floor beside the hip. mistake: only the arms move, the chest stays square
twistSit({C0:[0,4.6,.35],C1:[3.25,.62,-1.75],stiff:1,arm:(C,r)=>(S,s)=>{const a=Math.abs(r),f=C.clone().sub(S).normalize();return {G:C.clone().add(V(.33*s*(1-.7*a),0,-.33*Math.sign(r)*s*a*.9)),f,k:V(0,1,.35),pole:V(.8*s,-.8,-.4),curl:.35}}});
