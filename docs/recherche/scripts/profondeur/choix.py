import warnings;warnings.filterwarnings('ignore')
from profondeur import *
for b in(.08,.12,.15,.2):
    for n,z in(('2020-23',A),('2024-26',B)):
        z=z[z.d>3];p=S(lg(z.p)+b*(z.d-3));g=ll(z.y,z.p/100)-ll(z.y,p);w=(z.t//604800).astype(int);s=np.bincount(w-w.min(),g);print(b,n,'n',len(z),'semaines',w.nunique(),f'gain {1e4*g.mean():+.0f} (t {s.sum()/np.sqrt((s**2).sum()):+.1f}) annonce {z.p.mean():.1f} corrige {100*p.mean():.1f} reel {100*z.y.mean():.1f}')
