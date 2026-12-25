# où sont les achats bloqués : chaque achat des 27 cas, avec l'âge du plus bas, la crypto et l'attente
from g0 import *;import g0,sim
@nb.njit
def s7(O,H,L,C,Zt,Zl,Zh,ok,lk):   # tous les départs indépendants : chaque achat possible, une position à la fois, vendu ou non ; renvoie la liste
    n=O.shape[1];q=-1;f=0.;kl=0;P=0.;s0=-1;out=[]
    for k in range(n):
        if q>=0 and k>kl and H[q,k]>=f*1.02/F2:out.append((q,kl,k,f));q=-1;s0=-1
        if q<0:
            if lk[k]:
                b=-1;bd=9.
                for s in range(2):
                    z=Zt[s,k]
                    if ok[s,k] and z==z and 1-z/O[s,k]<bd:bd=1-z/O[s,k];b=s
                keep=False
                if s0>=0 and ok[s0,k]:lo=Zl[s0,k];hi=Zh[s0,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Zt[s0,k]
                if not keep:
                    s0=b
                    if b>=0:P=Zt[b,k]
            if s0>=0 and L[s0,k]<=P:q=s0;f=min(P,O[s0,k]);kl=k
    if q>=0:out.append((q,kl,n+99999,f))
    return out
if __name__=='__main__':
    ini7();T5,O,H,L,C,Z,hr,ag,bu=n1.D;G['Z:actuel']=G['ZX'];R=[];M_=sys.argv[1].split(',')
    for m in M_:
        if m!='actuel':G['Z:'+m]=sim.zx(m)
    age=np.stack([n1.lowage(L[q],1440) for q in(0,1)])
    for m in M_:
        for a in(80,81,82):
            for b in(82,83,84):
                pk=lambda x:np.stack([G['Z:'+m][0,a-74+x],G['Z:'+m][1,b-74+x]])
                for i0 in range(0,len(T5)-288*60,288*30):   # un départ tous les 30 jours, sur 1 an
                    j=min(len(T5),i0+288*365)
                    for q,k0,k1,f in s7(O[:,i0:j],H[:,i0:j],L[:,i0:j],C[:,i0:j],pk(0)[:,i0:j],pk(-4)[:,i0:j],pk(4)[:,i0:j],G['base'][:,i0:j],G['lk'][0][i0:j]):R.append((m,q,T5[i0+k0],(k1-k0)/288,age[q,i0+k0]/12,bu[q,i0+k0],f,j-i0-k0))
    d=pd.DataFrame(R,columns=['m','q','t','w','age','bu','f','rest']);d['j']=pd.to_datetime(d.t,unit='s').dt.floor('D');u=d.drop_duplicates(['m','q','t','f']);print('achats différents',len(u))
    x=u[(u.w>45)&(u.rest>288*45)].copy();x['c']=np.where(x.q==0,'BTC','ETH');g=x.groupby(['c','j']).agg(cas=('w','size'),modeles=('m','nunique'),attente=('w','min'),age=('age','median'),dessus=('bu','max')).reset_index();print(g.to_string())
    u=u[u.rest>288*30];u['b']=pd.cut(u.age,[0,30,36,48,72,96,121],labels=['<30','30-36','36-48','48-72','72-96','96+']);u['jour']=u.t//(86400*3)
    for per,z in(('2020-22',u.t<1.6725e9),('2023-26',u.t>=1.6725e9)):
        for q in(0,1):print(per,'BTC' if q==0 else 'ETH',' | '.join(f"{('MM200 ' if s else '')}{k}: {100*(v.w>30).mean():.0f} % bloqués >30 j ({v.jour.nunique()} épisodes)" for (s,k),v in u[z&(u.q==q)].groupby(['bu','b'],observed=True) if len(v)>3))
