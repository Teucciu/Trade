from toucher import *
# achat au prix du marché quand la chance vaut c, une fois par 6 h et crypto
R=[]
for s in D:
    d=D[s];j=np.searchsorted(d['T'],d['t']);y=d['fm'][np.minimum(j,len(d['fm'])-1)]>=d['o']*G
    lt=d['hi'];
    for t,c,v,k,o in zip(d['t'],d['c'][:,0],y,j,d['o']):
        m=d['hi'][k:k+8640].max() if k+8640<=len(d['hi']) else np.nan
        R.append((t,s,c,v,np.nan if m!=m else float(m<o*G)))
q=pd.DataFrame(R,columns='t s c y st'.split())
for n,a,b in Y:
    for lo,hi in((68,72),(73,77),(78,82),(83,87)):
        z=q[(q.t>=a)&(q.t<b)&(q.c>=lo)&(q.c<hi)].copy();z['b']=z.t//21600;z=z.groupby(['b','s']).first().reset_index();z['y']=z.y.astype(float);w=z.dropna(subset=['st']);print(n,f'chance {lo}-{hi} n {len(z)} +2% en 3 j {100*z.y.mean():.1f} +-{100*se(z.y.values,z.t.values):.1f} | bloque plus de 30 j {100*w.st.mean():.1f}')
