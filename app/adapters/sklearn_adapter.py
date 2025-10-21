from __future__ import annotations
from typing import Any
import joblib, json, os

class SklearnAdapter:
    def __init__(self, model_dir: str):
        self.model = joblib.load(os.path.join(model_dir, "model.joblib"))

    def predict(self, inputs: Any) -> Any:
        # accept list or list[list]
        import numpy as np
        X = np.array(inputs, dtype=float)
        if X.ndim == 1: X = X.reshape(1,-1)
        y = self.model.predict(X).tolist()
        return {"predictions": y}
