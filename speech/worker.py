"""Local speech engines. Standard output is a line-delimited JSON channel."""
import base64
import contextlib
import io
import json
from pathlib import Path
import sys
import wave

ROOT = Path(__file__).resolve().parent.parent / ".speech"


def load_engine(kind, backend):
    if kind == "stt":
        from faster_whisper import WhisperModel
        model = WhisperModel(str(ROOT / "whisper-base"), device="cpu", compute_type="int8", cpu_threads=4)

        def recognize(data):
            audio = io.BytesIO(base64.b64decode(data["audio"], validate=True))
            segments, _ = model.transcribe(audio, language="en", beam_size=3, vad_filter=True)
            return {"text": " ".join(s.text.strip() for s in segments).strip()}
        return recognize

    import numpy as np
    folder = ROOT / "kokoro"
    if backend == "onnx":
        from kokoro_onnx import Kokoro
        model = Kokoro(str(folder / "kokoro-v1.0.int8.onnx"), str(folder / "voices-v1.0.bin"))

        def render(text):
            return model.create(text, voice="af_heart", speed=0.98, lang="en-us")
    else:
        import torch
        from kokoro import KModel, KPipeline
        torch.set_num_threads(4)
        model = KModel(repo_id="hexgrad/Kokoro-82M", config=str(folder / "config.json"),
                       model=str(folder / "kokoro-v1_0.pth")).eval()
        pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M", model=model)

        def render(text):
            with torch.inference_mode():
                parts = [audio.cpu().numpy() for _, _, audio in pipe(text, voice=str(folder / "af_heart.pt")) if audio is not None]
            return np.concatenate(parts), 24000

    def synthesize(data):
        samples, rate = render(data["text"])
        pcm = (np.clip(samples, -1, 1) * 32767).astype("<i2")
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wav:
            wav.setparams((1, 2, rate, 0, "NONE", ""))
            wav.writeframes(pcm.tobytes())
        return {"audio": base64.b64encode(buf.getvalue()).decode("ascii")}
    return synthesize


if __name__ == "__main__":
    with contextlib.redirect_stdout(sys.stderr):
        engine = load_engine(*sys.argv[1:3])
    for line in sys.stdin:
        try:
            with contextlib.redirect_stdout(sys.stderr):
                result = engine(json.loads(line))
        except Exception as exc:
            result = {"error": str(exc) or type(exc).__name__}
        print(json.dumps(result), flush=True)
