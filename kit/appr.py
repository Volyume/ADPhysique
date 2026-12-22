# add reviewed ids to vapproved.txt, plan-builder exercises first
import sys,json,os
P=json.load(open('plan.json'));ks=list(P);rank={i:(k,j) for k,n in enumerate(ks) for j,i in enumerate(P[n])}
a=set(open('vapproved.txt').read().split())|set(sys.argv[1:]);o=sorted(a,key=lambda i:rank.get(i,(9,0)));open('va.tmp','w').write('\n'.join(o)+'\n');os.rename('va.tmp','vapproved.txt');print(len(o))
