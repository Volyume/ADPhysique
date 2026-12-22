import sys,subprocess
# stack check pictures of several ids into one image
o=sys.argv[1];ids=sys.argv[2:]
subprocess.run(['ffmpeg','-y','-loglevel','error']+sum([['-i',f'chk/v_{i}.png'] for i in ids],[])+(['-filter_complex',''.join(f'[{k}]' for k in range(len(ids)))+f'vstack={len(ids)}'] if len(ids)>1 else [])+[o],check=True)
