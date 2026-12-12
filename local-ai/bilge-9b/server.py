"""
SurHattı 2053 · Yerel Bilge-9B sunucusu (TÜBİTAK BİLGEM)

OpenAI uyumlu uç nokta: http://localhost:8000/v1/chat/completions
Bu dosya model klasörüne (ör. C:\\Users\\baris\\Desktop\\Bilge-9B-base) kopyalanıp
oradan çalıştırılır:  python server.py

6 GB VRAM (RTX 3050) için: 4-bit NF4 nicemleme, GPU'da en fazla 4500 MiB,
sığmayan katmanlar CPU belleğine ve ./offload klasörüne taşınır.
"""

from __future__ import annotations

import json
import os
import threading
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Optional, Union

# transformers 5.x varsayılan olarak Hub'dan hızlandırıcı çekirdekler (ör. liger) indirir;
# bunlar Windows'ta olmayan triton'a ihtiyaç duyar ve yükleme sonunda çöker.
os.environ.setdefault("USE_HUB_KERNELS", "0")
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

import torch
import uvicorn
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse, StreamingResponse
from accelerate import init_empty_weights
from pydantic import BaseModel, Field
from transformers import (
    AutoConfig,
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    StoppingCriteria,
    StoppingCriteriaList,
    TextIteratorStreamer,
)

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = os.environ.get("BILGE_MODEL_PATH", str(BASE_DIR))
MODEL_ID = os.environ.get("BILGE_MODEL_ID", "bilge-9b")
API_KEY = os.environ.get("BILGE_API_KEY", "local-bilge-9b")
HOST = os.environ.get("BILGE_HOST", "127.0.0.1")
PORT = int(os.environ.get("BILGE_PORT", "8000"))
# RTX 3050 + CPU hibrit modda hızlı yanıt için üretim sınırları (ortam değişkeniyle değiştirilebilir).
MAX_NEW_TOKENS = int(os.environ.get("BILGE_MAX_NEW_TOKENS", "120"))
GEN_MAX_SECONDS = float(os.environ.get("BILGE_GEN_MAX_SECONDS", "90"))
GPU_MAX_MEMORY = os.environ.get("BILGE_GPU_MAX_MEMORY", "4500MiB")
CPU_MAX_MEMORY = os.environ.get("BILGE_CPU_MAX_MEMORY", "16GiB")
# Çalışma dizininden bağımsız olsun diye ./offload, model klasörüne göre çözülür.
OFFLOAD_DIR = BASE_DIR / "offload"

# Base (talimat ayarı yapılmamış) model için sohbet şablonu yoksa kullanılan biçim.
ROLE_LABELS = {"system": "Sistem", "user": "Kullanıcı", "assistant": "Asistan"}
TURN_STOP = "\n### Kullanıcı:"
# `raw` (few-shot tamamlama) kipinde base modelin kendi kendine yeni soru üretmesini engelleyen varsayılan durdurma dizileri.
RAW_STOPS = ["\n\n", "\nSoru:", "\nSORU:", "\nKullanıcı", "###"]

state: dict = {"model": None, "tokenizer": None, "device": None, "loaded_at": None, "load_seconds": None}
generate_lock = threading.Lock()


def parse_memory(value: str) -> int:
    units = {"KIB": 2**10, "MIB": 2**20, "GIB": 2**30, "KB": 10**3, "MB": 10**6, "GB": 10**9}
    v = value.strip().upper()
    for unit, factor in units.items():
        if v.endswith(unit):
            return int(float(v[: -len(unit)]) * factor)
    return int(v)


# NF4 ağırlık 0,5 bayt + blok ölçekleri (double quant ile) ≈ 0,53 bayt/parametre.
NF4_BYTES = 0.53
FP16_BYTES = 2


def plan_device_map() -> tuple[dict, str]:
    """
    Katman dağılımını yüklemeden önce hesaplar. transformers 5.x, device_map="auto" ile
    katmanları önce 4-bit'e çevirip sonra CPU'ya taşıdığı için CPU katmanları boş (meta)
    tensörlerde kalır ve bitsandbytes çöker. Hazır bir harita verildiğinde CPU'daki
    katmanlar nicemlenmeden (llm_int8_enable_fp32_cpu_offload) yüklenir.
    """
    config = AutoConfig.from_pretrained(MODEL_PATH)
    with init_empty_weights():
        meta = AutoModelForCausalLM.from_config(config)

    lists = [(n, m) for n, m in meta.named_modules() if isinstance(m, torch.nn.ModuleList) and len(m) > 0]
    layers_name, _ = max(lists, key=lambda x: sum(p.numel() for p in x[1].parameters()))

    blocks: list[tuple[str, torch.nn.Module, bool]] = []

    def walk(prefix: str, module: torch.nn.Module) -> None:
        for name, child in module.named_children():
            full = f"{prefix}{name}"
            if full == layers_name:
                blocks.extend((f"{full}.{i}", layer, True) for i, layer in enumerate(child))
            elif layers_name.startswith(full + "."):
                walk(full + ".", child)
            elif any(True for _ in child.parameters()) or any(True for _ in child.buffers()):
                blocks.append((full, child, False))

    walk("", meta)

    quantized = {
        id(m.weight) for n, m in meta.named_modules() if isinstance(m, torch.nn.Linear) and n.split(".")[-1] != "lm_head"
    }
    seen: set[int] = set()

    def size(module: torch.nn.Module, on_gpu: bool) -> int:
        total = 0.0
        for p in module.parameters():
            if id(p) in seen:
                continue
            seen.add(id(p))
            total += p.numel() * (NF4_BYTES if on_gpu and id(p) in quantized else FP16_BYTES)
        return int(total)

    gpu_budget, cpu_budget = parse_memory(GPU_MAX_MEMORY), parse_memory(CPU_MAX_MEMORY)
    device_map: dict = {}
    gpu_used = 0
    for name, module, is_layer in blocks:
        if not is_layer:
            device_map[name] = 0
            gpu_used += size(module, True)

    cpu_used, gpu_layers, cpu_layers, spill = 0, 0, 0, False
    for name, module, is_layer in blocks:
        if not is_layer:
            continue
        if not spill:
            s = size(module, True)
            if gpu_used + s <= gpu_budget:
                device_map[name] = 0
                gpu_used += s
                gpu_layers += 1
                continue
            seen.difference_update(id(p) for p in module.parameters())
            spill = True
        device_map[name] = "cpu"
        cpu_used += size(module, False)
        cpu_layers += 1

    if cpu_used > cpu_budget:
        raise RuntimeError(
            f"Model sığmıyor: CPU'ya {cpu_used / 2**30:.1f} GiB gerekiyor, sınır {CPU_MAX_MEMORY}. "
            "BILGE_CPU_MAX_MEMORY veya BILGE_GPU_MAX_MEMORY değerini artırın."
        )
    summary = (
        f"GPU: {gpu_layers} katman (~{gpu_used / 2**20:.0f} MiB, 4-bit) · "
        f"CPU: {cpu_layers} katman (~{cpu_used / 2**20:.0f} MiB, fp16)"
    )
    return device_map, summary


def load_model() -> None:
    started = time.time()
    tokenizer = AutoTokenizer.from_pretrained(MODEL_PATH)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    if torch.cuda.is_available():
        quant = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_compute_dtype=torch.float16,
            bnb_4bit_use_double_quant=True,
            # GPU'ya sığmayan katmanlar CPU'da fp32 olarak tutulabilsin.
            llm_int8_enable_fp32_cpu_offload=True,
        )
        OFFLOAD_DIR.mkdir(exist_ok=True)
        device_map, split = plan_device_map()
        print(f"Katman dağılımı · {split}")
        model = AutoModelForCausalLM.from_pretrained(
            MODEL_PATH,
            quantization_config=quant,
            device_map=device_map,
            max_memory={0: GPU_MAX_MEMORY, "cpu": CPU_MAX_MEMORY},
            offload_folder=str(OFFLOAD_DIR),
            dtype=torch.float16,
            low_cpu_mem_usage=True,
            use_kernels=False,
        )
        device = f"cuda ({torch.cuda.get_device_name(0)}) · {split}"
    else:
        print("UYARI: CUDA bulunamadı, model CPU'da nicemlemesiz yükleniyor (çok yavaş).")
        model = AutoModelForCausalLM.from_pretrained(MODEL_PATH, dtype=torch.float32, low_cpu_mem_usage=True, use_kernels=False)
        device = "cpu"

    model.eval()
    state.update(
        model=model,
        tokenizer=tokenizer,
        device=device,
        loaded_at=int(time.time()),
        load_seconds=round(time.time() - started, 1),
    )
    print(f"Bilge-9B hazır · {device} · {state['load_seconds']} sn · http://{HOST}:{PORT}/v1/chat/completions")


@asynccontextmanager
async def lifespan(_: FastAPI):
    load_model()
    yield


class UTF8JSONResponse(JSONResponse):
    media_type = "application/json; charset=utf-8"


app = FastAPI(title="Bilge-9B Yerel API", version="1.0.0", lifespan=lifespan, default_response_class=UTF8JSONResponse)


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    model: Optional[str] = None
    messages: List[ChatMessage]
    max_tokens: int = Field(default=512, ge=1, le=4096)
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    top_p: float = Field(default=0.9, gt=0.0, le=1.0)
    # Base modeller kendini tekrar etmeye eğilimli; 1,0 = ceza yok.
    repetition_penalty: float = Field(default=1.18, ge=1.0, le=2.0)
    stop: Optional[Union[str, List[str]]] = None
    stream: bool = False
    # True: mesajlar rol etiketi eklenmeden art arda birleştirilir; istem "Soru: …\nCevap:" ile biten few-shot metindir.
    raw: bool = False


def require_key(authorization: Optional[str] = Header(default=None)) -> None:
    if not API_KEY:
        return
    if authorization != f"Bearer {API_KEY}":
        raise HTTPException(status_code=401, detail="Geçersiz veya eksik API anahtarı")


def build_prompt(messages: List[ChatMessage], raw: bool = False) -> tuple[str, List[str]]:
    tokenizer = state["tokenizer"]
    if raw:
        return "\n\n".join(m.content.strip() for m in messages), list(RAW_STOPS)
    plain = [{"role": m.role, "content": m.content} for m in messages]
    if getattr(tokenizer, "chat_template", None):
        return tokenizer.apply_chat_template(plain, tokenize=False, add_generation_prompt=True), []
    parts = [f"### {ROLE_LABELS.get(m['role'], m['role'])}:\n{m['content'].strip()}\n" for m in plain]
    parts.append("### Asistan:\n")
    return "\n".join(parts), [TURN_STOP]


class _StopFlag(StoppingCriteria):
    def __init__(self, event: threading.Event):
        self.event = event

    def __call__(self, input_ids, scores, **kwargs) -> bool:
        return self.event.is_set()


def effective_max_tokens(req: ChatRequest) -> int:
    return min(req.max_tokens, MAX_NEW_TOKENS)


def prepare(req: ChatRequest):
    model, tokenizer = state["model"], state["tokenizer"]
    prompt, default_stops = build_prompt(req.messages, req.raw)
    stops = default_stops + ([req.stop] if isinstance(req.stop, str) else (req.stop or []))
    inputs = tokenizer(prompt, return_tensors="pt").to(model.device)
    gen_kwargs = {
        "max_new_tokens": effective_max_tokens(req),
        "max_time": GEN_MAX_SECONDS,
        "pad_token_id": tokenizer.pad_token_id,
        "eos_token_id": tokenizer.eos_token_id,
        "repetition_penalty": req.repetition_penalty,
    }
    if req.temperature > 0:
        gen_kwargs.update(do_sample=True, temperature=req.temperature, top_p=req.top_p)
    else:
        gen_kwargs["do_sample"] = False
    return inputs, gen_kwargs, stops


def completion_id() -> str:
    return f"chatcmpl-{uuid.uuid4().hex[:24]}"


def generate(req: ChatRequest) -> dict:
    model, tokenizer = state["model"], state["tokenizer"]
    inputs, gen_kwargs, stops = prepare(req)
    with generate_lock, torch.inference_mode():
        output = model.generate(**inputs, **gen_kwargs)
    new_tokens = output[0][inputs["input_ids"].shape[1]:]
    text = tokenizer.decode(new_tokens, skip_special_tokens=True)

    finish_reason = "length" if len(new_tokens) >= effective_max_tokens(req) else "stop"
    for s in stops:
        idx = text.find(s)
        if idx != -1:
            text, finish_reason = text[:idx], "stop"

    prompt_tokens = int(inputs["input_ids"].shape[1])
    completion_tokens = int(len(new_tokens))
    return {
        "id": completion_id(),
        "object": "chat.completion",
        "created": int(time.time()),
        "model": MODEL_ID,
        "choices": [{"index": 0, "message": {"role": "assistant", "content": text.strip()}, "finish_reason": finish_reason}],
        "usage": {"prompt_tokens": prompt_tokens, "completion_tokens": completion_tokens, "total_tokens": prompt_tokens + completion_tokens},
    }


def stream_generate(req: ChatRequest):
    """OpenAI uyumlu SSE akışı. Yavaş donanımda metin üretildikçe istemciye ulaşır."""
    model, tokenizer = state["model"], state["tokenizer"]
    inputs, gen_kwargs, stops = prepare(req)
    streamer = TextIteratorStreamer(tokenizer, skip_prompt=True, skip_special_tokens=True)
    stop_event = threading.Event()
    gen_kwargs.update(streamer=streamer, stopping_criteria=StoppingCriteriaList([_StopFlag(stop_event)]))

    def run() -> None:
        try:
            with generate_lock, torch.inference_mode():
                model.generate(**inputs, **gen_kwargs)
        finally:
            streamer.end()

    threading.Thread(target=run, daemon=True).start()

    cid, created = completion_id(), int(time.time())

    def chunk(delta: dict, finish: Optional[str] = None) -> str:
        body = {"id": cid, "object": "chat.completion.chunk", "created": created, "model": MODEL_ID,
                "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
        return f"data: {json.dumps(body, ensure_ascii=False)}\n\n"

    # Bir durdurma dizisinin yarısı gönderilmesin diye en uzun dizi kadar metin bekletilir.
    hold = max((len(s) for s in stops), default=0)
    buffer, finish = "", "length"
    try:
        yield chunk({"role": "assistant"})
        for piece in streamer:
            buffer += piece
            hit = min((i for i in (buffer.find(s) for s in stops) if i != -1), default=-1)
            if hit != -1:
                if buffer[:hit]:
                    yield chunk({"content": buffer[:hit]})
                buffer, finish = "", "stop"
                stop_event.set()
                break
            if len(buffer) > hold:
                out, buffer = buffer[: len(buffer) - hold], buffer[len(buffer) - hold:]
                yield chunk({"content": out})
        else:
            finish = "stop"
        if buffer:
            yield chunk({"content": buffer})
        yield chunk({}, finish)
        yield "data: [DONE]\n\n"
    finally:
        # İstemci bağlantıyı keserse üretim de durur ve GPU kilidi serbest kalır.
        stop_event.set()


@app.get("/health")
def health() -> dict:
    ready = state["model"] is not None
    info = {"status": "ready" if ready else "loading", "model": MODEL_ID, "device": state["device"], "load_seconds": state["load_seconds"]}
    if ready and torch.cuda.is_available():
        info["gpu_memory_mib"] = round(torch.cuda.memory_allocated(0) / 2**20)
    return info


@app.get("/v1/models", dependencies=[Depends(require_key)])
def list_models() -> dict:
    return {"object": "list", "data": [{"id": MODEL_ID, "object": "model", "created": state["loaded_at"], "owned_by": "tubitak-bilgem"}]}


@app.post("/v1/chat/completions", dependencies=[Depends(require_key)])
async def chat_completions(req: ChatRequest):
    if state["model"] is None:
        raise HTTPException(status_code=503, detail="Model henüz yükleniyor")
    if not req.messages:
        raise HTTPException(status_code=400, detail="messages boş olamaz")
    if req.stream:
        return StreamingResponse(
            stream_generate(req),
            media_type="text/event-stream; charset=utf-8",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )
    return await run_in_threadpool(generate, req)


if __name__ == "__main__":
    uvicorn.run(app, host=HOST, port=PORT, log_level="info")
