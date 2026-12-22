"""same stills as vrun.py check, drawn at the size they are shown (480 px) so that they cost a third of the time. kit.js itself is not touched"""
import sys
src=open('/home/claude/w/vrun.py').read()
src=src.replace("    g=b.new_page();g.on(","    g=b.new_page();g.route('**/v/kit.js',lambda rt:rt.fulfill(content_type='text/javascript',body=open('/home/claude/w/v/kit.js').read().replace('const W=864,H=864','const W=480,H=480').replace('mapSize.set(2048,2048)','mapSize.set(1024,1024)')));g.on(",1)
src=src.replace("print(slug,'reach miss'","print(time.strftime('%H:%M:%S'),slug,'reach miss'")
src=src.replace("print(slug,'FAILED'","print(slug,'FAILED'");exec(src)
