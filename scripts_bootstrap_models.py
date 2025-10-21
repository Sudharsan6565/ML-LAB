from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from joblib import dump
from pathlib import Path
import json

X,y = load_iris(return_X_y=True)
Xtr,Xte,ytr,yte = train_test_split(X,y,test_size=0.2,random_state=42)
clf = LogisticRegression(max_iter=200).fit(Xtr,ytr)
p = Path("models/iris-sklearn/1"); p.mkdir(parents=True, exist_ok=True)
dump(clf, p/"model.joblib")
(p/"meta.json").write_text(json.dumps({
  "name":"iris-sklearn","version":"1","adapter":"sklearn"
}))
print("ok")
