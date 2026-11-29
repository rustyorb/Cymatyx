"""Install both local models. A successful setup includes a real speech round trip."""
import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import venv

PROJECT = Path(__file__).resolve().parent.parent
ROOT = PROJECT / ".speech"
ROOT.mkdir(exist_ok=True)
READY = ROOT / "installed.json"
WHISPER_REV = "ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66"


def obtain(dest, url=None, source=None):
    if dest.is_file() and dest.stat().st_size:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as temp:
        tmp = Path(temp.name)
    try:
        print("Installing", dest.name, flush=True)
        if source:
            shutil.copyfile(source, tmp)
        else:
            with urllib.request.urlopen(url, timeout=90) as response, tmp.open("wb") as out:
                shutil.copyfileobj(response, out)
                size = response.headers.get("Content-Length")
                if size and out.tell() != int(size):
                    raise RuntimeError("Incomplete download: " + dest.name)
        if not tmp.stat().st_size:
            raise RuntimeError("Empty asset: " + dest.name)
        tmp.replace(dest)
    finally:
        tmp.unlink(missing_ok=True)


def run_engine(cfg, kind, request):
    proc = subprocess.run([cfg[kind], "-u", str(PROJECT / "speech/worker.py"), kind, cfg["backend"]],
                          input=json.dumps(request) + "\n", capture_output=True, text=True, encoding="utf8",
                          env={**os.environ, "HF_HUB_OFFLINE": "1", "PYTHONIOENCODING": "utf-8"},
                          errors="replace", timeout=900)
    if proc.returncode or not proc.stdout.strip():
        raise RuntimeError(proc.stderr[-1800:] or f"{kind} worker exited {proc.returncode}")
    result = json.loads(proc.stdout.strip().splitlines()[-1])
    if "error" in result:
        raise RuntimeError(kind + ": " + result["error"])
    return result


def install():
    if READY.is_file():
        cfg = json.loads(READY.read_text())
        if all(Path(cfg[key]).is_file() for key in ("tts", "stt")) and all(
            (ROOT / path).is_file() and (ROOT / path).stat().st_size for path in cfg.get("files", [])) and cfg.get("files"):
            return
    existing = os.environ.get("CYMATYX_KOKORO_ROOT")
    tts = os.environ.get("CYMATYX_TTS_PYTHON")
    stt = os.environ.get("CYMATYX_STT_PYTHON")
    if not tts or not stt:
        env = ROOT / "venv"
        python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
        if not python.is_file():
            venv.create(env, with_pip=True)
        packages = []
        if not tts:
            packages.append("kokoro-onnx==0.6.1")
            tts = str(python)
        if not stt:
            packages.append("faster-whisper==1.2.1")
            stt = str(python)
        subprocess.run([str(python), "-m", "pip", "install", *packages], check=True)
    files = []
    if existing:
        root = Path(existing) / "api/src"
        for name in ("kokoro-v1_0.pth", "config.json", "af_heart.pt"):
            target = ROOT / "kokoro" / name
            source = root / ("voices" if name.endswith(".pt") else "models") / "v1_0" / name
            obtain(target, source=source)
            files.append(str(target.relative_to(ROOT)))
    else:
        for name in ("kokoro-v1.0.int8.onnx", "voices-v1.0.bin"):
            target = ROOT / "kokoro" / name
            obtain(target, "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/" + name)
            files.append(str(target.relative_to(ROOT)))
    cache = Path(os.environ.get("HF_HUB_CACHE", Path(os.environ.get("HF_HOME", Path.home()/".cache/huggingface"))/"hub"))
    for name in ("config.json", "model.bin", "tokenizer.json", "vocabulary.txt"):
        target = ROOT / "whisper-base" / name
        cached = cache / "models--Systran--faster-whisper-base/snapshots" / WHISPER_REV / name
        obtain(target, f"https://huggingface.co/Systran/faster-whisper-base/resolve/{WHISPER_REV}/{name}",
               cached if cached.is_file() else None)
        files.append(str(target.relative_to(ROOT)))
    cfg = {"tts": tts, "stt": stt, "backend": "torch" if existing else "onnx", "files": files}
    print("Testing Kokoro -> WAV -> Whisper on CPU...", flush=True)
    audio = run_engine(cfg, "tts", {"text": "The microphone is ready. Take a slow breath."})
    (ROOT / "heart-preview.wav").write_bytes(base64.b64decode(audio["audio"]))
    transcript = run_engine(cfg, "stt", audio)["text"]
    if not ("breath" in transcript.lower() and "microphone" in transcript.lower()):
        raise RuntimeError("Speech self-test failed: " + repr(transcript))
    print("Whisper heard:", transcript, flush=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf8", dir=ROOT, delete=False) as manifest:
        json.dump(cfg, manifest)
    Path(manifest.name).replace(READY)


if __name__ == "__main__":
    install()
