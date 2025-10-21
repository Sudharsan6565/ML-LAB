from __future__ import annotations
import json, os, glob
from dataclasses import dataclass
from typing import Dict, Any, Tuple

@dataclass(frozen=True)
class ModelInfo:
    key: str           # "name:version"
    name: str
    version: str
    adapter: str       # "sklearn" | "openai-chat" | "deepseek-chat"
    path: str | None   # file/dir for local loaders

class Registry:
    def __init__(self, root="models"):
        self.root = root
        self.models: Dict[str,ModelInfo] = {}
        self.reload()

    def reload(self):
        self.models.clear()
        for meta_path in glob.glob(os.path.join(self.root, "*", "*", "meta.json")):
            with open(meta_path) as f:
                meta = json.load(f)
            name = meta["name"]; ver = meta["version"]; adapter = meta["adapter"]
            key = f"{name}:{ver}"
            path = os.path.dirname(meta_path)
            self.models[key] = ModelInfo(key, name, ver, adapter, path)

    def resolve(self, ident: str) -> Tuple[ModelInfo, str]:
        # ident is "name:version"
        if ident not in self.models:
            raise KeyError(f"unknown model {ident}")
        return self.models[ident], self.models[ident].adapter
