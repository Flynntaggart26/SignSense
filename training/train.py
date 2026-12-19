from __future__ import annotations
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression, SGDClassifier
from sklearn.metrics import f1_score
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.preprocessing import StandardScaler

LABELS=['neutral','point','fist','palm','pinch']
FEATURES=[f'f{i}' for i in range(63)]
CANDIDATES=[('logistic-C0.1','softmax',lambda:LogisticRegression(C=0.1,max_iter=2000,random_state=42)),('logistic-C1','softmax',lambda:LogisticRegression(C=1,max_iter=2000,random_state=42)),('sgd-log-loss','ovr',lambda:SGDClassifier(loss='log_loss',random_state=42,max_iter=2000,tol=1e-4))]

def _validate(df:pd.DataFrame, sessions:bool=True)->None:
    required={'session','trial','label',*FEATURES}
    missing=required-set(df.columns)
    if missing: raise ValueError(f'Missing columns: {sorted(missing)}')
    if df[list(required)].isna().any().any(): raise ValueError('Training data contains missing values')
    if not set(df.label).issubset(LABELS): raise ValueError('Unknown label')
    if not np.isfinite(df[FEATURES].to_numpy(dtype=float)).all(): raise ValueError('Features must be finite')
    if df.duplicated(['session','trial']).any(): raise ValueError('Duplicate session/trial IDs')
    if sessions:
        if set(df.session)!={1,2,3,4,5}: raise ValueError('Require sessions 1 through 5')
        counts=df.groupby(['session','label']).size()
        if len(counts)!=25 or not (counts==15).all(): raise ValueError('Require 15 examples of every label in each session')
        if not (df.groupby('session').trial.nunique()==75).all(): raise ValueError('Each session requires 75 unique trial IDs')

def split(df:pd.DataFrame)->tuple[pd.DataFrame,pd.DataFrame]:
    _validate(df)
    return df[df.session<5].copy(),df[df.session==5].copy()

def fit(df:pd.DataFrame)->dict:
    if set(df.session)!={1,2,3,4}: raise ValueError('fit accepts development sessions 1 through 4 only')
    if df.duplicated(['session','trial']).any(): raise ValueError('Duplicate session/trial IDs')
    if not np.isfinite(df[FEATURES].to_numpy(dtype=float)).all(): raise ValueError('Features must be finite')
    counts=df.groupby(['session','label']).size()
    if len(counts)!=20 or not (counts==15).all(): raise ValueError('Development requires 15 examples of every label in each session')
    if not (df.groupby('session').trial.nunique()==75).all(): raise ValueError('Each development session requires 75 unique trial IDs')
    if set(df.label)!=set(LABELS): raise ValueError('Development data must contain all five labels')
    if not np.isfinite(df[FEATURES].to_numpy(dtype=float)).all(): raise ValueError('Features must be finite')
    X=df[FEATURES].to_numpy(dtype=float);y=df.label.to_numpy();groups=df.session.to_numpy();logo=LeaveOneGroupOut();ranked=[]
    for name,kind,factory in CANDIDATES:
        scores=[]
        for train_idx,val_idx in logo.split(X,y,groups):
            scaler=StandardScaler().fit(X[train_idx]);model=factory().fit(scaler.transform(X[train_idx]),y[train_idx]);pred=model.predict(scaler.transform(X[val_idx]));scores.append(float(f1_score(y[val_idx],pred,labels=LABELS,average='macro',zero_division=0)))
        mean=float(np.mean(scores));print(f'{name}: folds={scores}, mean_macro_f1={mean:.6f}');ranked.append((mean,name,kind,factory))
    _,name,kind,factory=max(ranked,key=lambda item:(item[0],-next(i for i,c in enumerate(CANDIDATES) if c[0]==item[1])))
    scaler=StandardScaler().fit(X);model=factory().fit(scaler.transform(X),y)
    weights=np.zeros((5,63));bias=np.zeros(5)
    for i,label in enumerate(LABELS):
        index=list(model.classes_).index(label);weights[i]=model.coef_[index];bias[i]=model.intercept_[index]
    print(f'selected={name}; fit on development sessions only')
    return {'version':1,'labels':LABELS,'mean':scaler.mean_.tolist(),'scale':scaler.scale_.tolist(),'W':weights.tolist(),'b':bias.tolist(),'kind':kind,'selected':name,'_estimator':model}
