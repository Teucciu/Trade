# Jeu de variables réduit, calculable avec 760 bougies 1 h + 600 jours (comme dans l'app), même modèle partout
import sys; TT=72
import t2; from t2 import *
KEEP=['hi24p','vol24','vold','volr24','rsid','clv7','rsi1h','rsi4h','roc4','roc12','roc24','roc72','roc168','roc336','bb20','bb72','bb168','vwap24','lo6','lo72','lo168','lo720','hi6','rng6','rng7','rng20','pos7','pos20','dd30','eff7','volratio','vspike6','ibs24','low_age','tr50','tr200','macdD','macdDd','pdh','pwl','acc7']
EX=['d','dv','repv','lrep','ldd','bas72v','bas168v']
if __name__=='__main__':
    init();TR[6]=rows(6);t2.TR=TR;SETS={'r46':KEEP+EX,'r26':['rng20','macdD','hi24p','vol24','vold','volr24','rsid','clv7','rsi4h','roc24','roc72','roc168','bb72','bb168','vwap24','lo72','lo168','lo720','rng7','dd30','volratio','tr200']+['d','dv','repv','lrep','ldd']}
    A=TR[6]
    S={};P={}
    for nm,fs in SETS.items():
        t2.FS=fs
        with ProcessPoolExecutor(4) as ex:
            for n,W,o_,ix,p in ex.map(fold,[(n,6,q) for n in(('lin8','lin','gbm') if nm=='r46' else ('lin','gbm')) for q in range(14)]):
                P.setdefault((nm,n),np.full(len(A),np.nan))[ix]=p
                for s,(z,pp) in o_.items(): S.setdefault((nm,n),{}).setdefault(s,np.full((len(O[s]['d']),len(GR)),np.nan))[z]=pp
        ok=~np.isnan(P[nm,'gbm']);a=ok&(A.t<1.704e9);b=ok&(A.t>=1.704e9)
        for n in(('lin8','lin','gbm') if nm=='r46' else ('lin','gbm')): print(nm,n,f"AUC {auc(A.y[a],P[nm,n][a]):.3f} {auc(A.y[b],P[nm,n][b]):.3f}",flush=True)
    pickle.dump((GR,S),open('data/t6.pkl','wb'))
