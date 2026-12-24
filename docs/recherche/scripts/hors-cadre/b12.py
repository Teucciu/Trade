from ev import *
load_('b11')
if __name__=='__main__':
    R=run(list(GR2),4);report(R);np.savez('../r25/b12.npz',**{f'r{i}':v for i,v in enumerate(R.values())},noms=np.array(list(R)));print('fin')
