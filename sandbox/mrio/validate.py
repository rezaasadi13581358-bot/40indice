import numpy as np
import pandas as pd
import pymrio
import json
rng=np.random.default_rng(42)
def check(nregions):
    regions=['Markazi','Tehran','Khuzestan'] if nregions==3 else [f'R{i:02}' for i in range(nregions)]
    sectors=['Agriculture','Mining','Manufacturing','Energy','Water','Construction','Trade','Transport','Finance','Services']
    idx=pd.MultiIndex.from_product([regions,sectors],names=['region','sector'])
    fd=pd.MultiIndex.from_product([regions,['final demand']],names=['region','category'])
    n=len(idx)
    A=rng.uniform(.001,.03,(n,n))
    A*=rng.uniform(.25,.65,n)/A.sum(axis=0)
    Y=np.zeros((n,nregions))
    for i in range(nregions): Y[i*10:(i+1)*10,i]=rng.uniform(50,150,10)
    y=Y.sum(axis=1)
    L=np.linalg.solve(np.eye(n)-A,np.eye(n))
    x=L@y
    Z=A*x[None,:]
    F=rng.uniform(.1,2,(3,n))*x
    io=pymrio.IOSystem(Z=pd.DataFrame(Z,index=idx,columns=idx),Y=pd.DataFrame(Y,index=idx,columns=fd))
    io.resources=pymrio.Extension(name='resources',F=pd.DataFrame(F,index=['water','energy','employment'],columns=idx))
    io.calc_all()
    expected={'A':A,'L':L,'x':x,'S':F/x,'M':(F/x)@L}
    actual={'A':io.A,'L':io.L,'x':io.x,'S':io.resources.S,'M':io.resources.M}
    checks={}
    for k in expected:
        a=np.asarray(actual[k]).reshape(expected[k].shape)
        checks[k]=bool(np.allclose(a,expected[k],rtol=1e-9,atol=1e-9))
    shock=np.zeros(n); shock[24]=10
    checks['shock']=bool(np.allclose(np.asarray(io.L)@shock,np.linalg.solve(np.eye(n)-A,shock)))
    checks['balance']=bool(np.allclose(x,Z.sum(axis=1)+y))
    checks['satellite_balance']=bool(np.allclose(expected['M']@y,F.sum(axis=1)))
    print(json.dumps({'regions':nregions,'nodes':n,'checks':checks,'data':'synthetic'}),flush=True)
    assert all(checks.values())
print('PyMRIO version:',pymrio.__version__,flush=True)
assert pymrio.__version__=='0.8.0'
check(3)
check(31)
