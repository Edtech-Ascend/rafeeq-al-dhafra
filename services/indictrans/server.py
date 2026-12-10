"""
Free Malayalam and Tamil translation for Rafeeq (LibreTranslate has no models for them).
IndicTrans2 distilled 200M by AI4Bharat (MIT licence): one model English -> Indic, one Indic -> English.
Same API shape as LibreTranslate: GET /languages, POST /translate {q, source, target}.
Only en<->ml and en<->ta; the app goes through English for every other language.
"""
import os
import threading

import torch
from fastapi import FastAPI, HTTPException
from IndicTransToolkit.processor import IndicProcessor
from pydantic import BaseModel
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

CODES = {"en": "eng_Latn", "ml": "mal_Mlym", "ta": "tam_Taml"}
MODELS = {
    "en-indic": os.environ.get("EN_INDIC", "ai4bharat/indictrans2-en-indic-dist-200M"),
    "indic-en": os.environ.get("INDIC_EN", "ai4bharat/indictrans2-indic-en-dist-200M"),
}
torch.set_num_threads(int(os.environ.get("THREADS", "2")))

app = FastAPI()
ip = IndicProcessor(inference=True)
loaded: dict = {}
lock = threading.Lock()  # one translation at a time keeps memory low on a small server


def model(direction: str):
    if direction not in loaded:
        name = MODELS[direction]
        tok = AutoTokenizer.from_pretrained(name, trust_remote_code=True)
        m = AutoModelForSeq2SeqLM.from_pretrained(name, trust_remote_code=True).eval()
        loaded[direction] = (tok, m)
    return loaded[direction]


def preload():
    # Download and load both models at start, so the first chat message does not wait for them.
    for d in MODELS:
        try:
            with lock:
                model(d)
        except Exception as e:  # e.g. no HF_TOKEN yet for the gated models
            print(f"indictrans: could not load {d}: {e}", flush=True)


threading.Thread(target=preload, daemon=True).start()


class Req(BaseModel):
    q: str
    source: str
    target: str


@app.get("/languages")
def languages():
    return [{"code": c, "name": c} for c in CODES]


@app.get("/health")
def health():
    return {"ok": True, "loaded": list(loaded)}


@app.post("/translate")
def translate(r: Req):
    if r.source not in CODES or r.target not in CODES or r.source == r.target or "en" not in (r.source, r.target):
        raise HTTPException(400, "only en<->ml and en<->ta")
    text = r.q.strip()[:2000]
    if not text:
        return {"translatedText": ""}
    src, tgt = CODES[r.source], CODES[r.target]
    with lock:
        tok, m = model("en-indic" if r.source == "en" else "indic-en")
        batch = ip.preprocess_batch([text], src_lang=src, tgt_lang=tgt)
        inputs = tok(batch, truncation=True, padding="longest", return_tensors="pt")
        with torch.inference_mode():
            out = m.generate(**inputs, use_cache=True, min_length=0, max_length=256, num_beams=4, num_return_sequences=1)
        decoded = tok.batch_decode(out, skip_special_tokens=True, clean_up_tokenization_spaces=True)
        return {"translatedText": ip.postprocess_batch(decoded, lang=tgt)[0]}
