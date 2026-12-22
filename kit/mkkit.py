import re
t=open('kit_top.js').read();t=t.replace("from './node_modules","from './node_modules")
open('kit.tmp','w').write(t+open('kit_pose.js').read()+open('kit_shoes.js').read()+open('kit_mats.js').read()+open('kit_end.js').read())
import os;os.replace('kit.tmp','kit.js')
