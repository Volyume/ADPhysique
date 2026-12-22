import sys;sys.argv=['run.py','none']
exec(open('run.py').read().split('with sync_playwright')[0])
M='chest back quads hamstrings glutes triceps biceps front_delts side_delts rear_delts traps calves forearms abs adductors tibialis neck'.split()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=open_ex(b,'_masks');fs=[]
    for m in M:
        g.evaluate(f"setM('{m}')")
        for d in ([18,3,36],[-18,3,-36]):
            f=f'chk/_m{len(fs)}.jpg';open(f,'wb').write(D(g.evaluate('a=>still(1,a)',d)));fs.append(f)
n=len(fs);subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f] for f in fs],[])+['-filter_complex',''.join(f'[{i}]crop=760:1000:160:40,scale=255:-1[a{i}];' for i in range(n))+''.join(f'[a{i}]' for i in range(n))+f'xstack=inputs={n}:fill=black:layout='+'|'.join(f'{(i%10)*255}_{(i//10)*335}' for i in range(n)),'chk/masks.png'],check=True)
