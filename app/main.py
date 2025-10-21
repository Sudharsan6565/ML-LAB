from __future__ import annotations
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import os, json
from app.registry import Registry
from app.adapters.sklearn_adapter import SklearnAdapter
from app.adapters.providers import OpenAIChatAdapter, DeepSeekChatAdapter

API_TOKEN = os.getenv("API_TOKEN","")

def bearer_auth(authorization: str | None = Header(None)):
    if not API_TOKEN:
        return
    if authorization != f"Bearer {API_TOKEN}":
        raise HTTPException(401, "invalid token")

app = FastAPI(title="ghostserve")
reg = Registry(root="models")

class PredictIn(BaseModel):
    inputs: object

@app.get("/api/healthz")
def health(): return {"ok": True}

@app.get("/api/readyz")
def ready(): return {"ready": True, "models": list(reg.models.keys())}

@app.get("/api/models")
def models(): return {"models": list(reg.models.keys())}

@app.post("/api/predict/{ident}", dependencies=[Depends(bearer_auth)])
def predict(ident: str, body: PredictIn):
    try:
        info, adapter = reg.resolve(ident)
    except KeyError:
        raise HTTPException(404, f"model {ident} not found")

    if adapter == "sklearn":
        runner = SklearnAdapter(info.path)
    elif adapter == "openai-chat":
        with open(f"{info.path}/meta.json") as f: meta = json.load(f)
        runner = OpenAIChatAdapter(model=meta.get("provider_model","gpt-4o-mini"))
    elif adapter == "deepseek-chat":
        with open(f"{info.path}/meta.json") as f: meta = json.load(f)
        runner = DeepSeekChatAdapter(model=meta.get("provider_model","deepseek-chat"))
    else:
        raise HTTPException(400, f"unsupported adapter {adapter}")

    return JSONResponse(runner.predict(body.inputs))

app.mount("/", StaticFiles(directory="dashboard", html=True), name="root")
