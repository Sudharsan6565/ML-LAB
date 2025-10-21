from __future__ import annotations
from typing import Any, Dict
import os, httpx

# OpenAI-style chat
class OpenAIChatAdapter:
    def __init__(self, model: str, base_url: str | None = None, api_key_env: str = "OPENAI_API_KEY"):
        self.model = model
        self.key = os.environ.get(api_key_env, "")
        self.base = base_url or os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1")
        if not self.key:
            raise RuntimeError(f"{api_key_env} not set")

    def predict(self, inputs: Any) -> Any:
        prompt = inputs if isinstance(inputs, str) else str(inputs)
        headers = {"Authorization": f"Bearer {self.key}"}
        body: Dict[str,Any] = {"model": self.model, "messages":[{"role":"user","content":prompt}]}
        with httpx.Client(timeout=60) as s:
            r = s.post(f"{self.base}/chat/completions", headers=headers, json=body)
            r.raise_for_status()
            data = r.json()
        text = data["choices"][0]["message"]["content"]
        return {"text": text}

# DeepSeek chat (compatible)
class DeepSeekChatAdapter(OpenAIChatAdapter):
    def __init__(self, model: str):
        super().__init__(model=model, base_url="https://api.deepseek.com", api_key_env="DEEPSEEK_API_KEY")
