import os
os.chdir('/home/claude/w')
open('v/kit.tmp','w').write(''.join(open(f).read() for f in ['kitv_top.js','kit_pose.js','kit_shoes.js','kit_mats.js','kitv_end.js']));os.replace('v/kit.tmp','v/kit.js')
