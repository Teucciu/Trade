# Ordre ajusté toutes les 1/4/8/12/24 h (prix gardé entre deux) ; et grille fine 0,25 %
import q8; from q8 import *
from b9 import table
if __name__=='__main__':
    A,M=q5.wf(.02,72)
    S=q5.series(M); f=mk(None,S,.8,'zone')
    def held(h,cancel=False):
        def g(x):
            v=f(x); lv=np.where(v['ok'],x['hi']*(1-v['s1']/100),np.nan); hr=(x['t']//3600)%h; q=(x['t']//3600+16)%h if h==24 else hr
            keep=pd.Series(np.where(q==0,np.nan_to_num(lv,nan=-1),np.nan)).ffill().values; k=keep>0
            return dict(ok=k,s1=np.where(k,(1-keep/x['hi'])*100,99.),g=2.)
        return g
    V={'ajusté chaque heure':f}
    for h in(4,8,12,24): V[f'ajusté toutes les {h} h']=held(h)
    G=q5.GRID.copy(); q5.GRID=np.arange(0,15.01,.25); S2=q5.series(M)
    def fine(x):
        s='BTC' if x is X['BTC'] else 'ETH'; ok=S2[s]>=.8; lv=np.where(ok.any(1),x['open']*(1-q5.GRID[ok.argmax(1)]/100),np.nan); s1=(1-lv/x['hi'])*100; return dict(ok=~np.isnan(s1),s1=np.nan_to_num(s1,nan=99.),g=2.)
    V['grille 0,25 %']=fine
    for T0,c in(('2020-07-01',('2020','2022','2023','2025','2027')),('2024-07-01',('2024','2025','2026','2027'))): table(V,'ajusté chaque heure',T0=T0,cuts=c); print()
    # gain par palier différent et nombre de paliers 1 : référence
