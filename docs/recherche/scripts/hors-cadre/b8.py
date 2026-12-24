from ev import *
load_('b5')
if __name__=='__main__':
    R=run(list(GR2),2);report(R);np.savez('../r25/b8.npz',**{f'r{i}':v for i,v in enumerate(R.values())},noms=np.array(list(R)));print('fin')
