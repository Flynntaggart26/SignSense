import pandas as pd
import pytest
from train import split, fit, LABELS

def sample_data():
    return pd.DataFrame([dict(session=s,trial=i+1,label=LABELS[i%5],**{f'f{j}':float(j==i%5) for j in range(63)}) for s in range(1,6) for i in range(75)])

def test_holdout_and_export():
    dev, final=split(sample_data())
    assert set(dev.session)=={1,2,3,4} and set(final.session)=={5}
    model=fit(dev)
    assert model['labels']==LABELS and len(model['W'])==5
    assert all(len(row)==63 for row in model['W'])
    with pytest.raises(ValueError,match='development sessions'):
        fit(sample_data())

def test_split_rejects_incomplete_or_invalid_trials():
    df=sample_data().query('session < 5')
    with pytest.raises(ValueError): split(df)
    df=sample_data();df.loc[0,'f0']=float('nan')
    with pytest.raises(ValueError): split(df)
