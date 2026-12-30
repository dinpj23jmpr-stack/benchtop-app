"""Draft Thai voice, run locally. stdin: [{"text":..., "out":...}]  argv: model_dir rate"""
import json, sys, wave
import numpy as np
import sherpa_onnx

d, rate = sys.argv[1], float(sys.argv[2])
known = {l.split(" ")[0] for l in open(f"{d}/tokens.txt", encoding="utf-8")} | {" "}
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=f"{d}/model.onnx", lexicon="", tokens=f"{d}/tokens.txt"), num_threads=4)))
for job in json.load(sys.stdin):
    # this voice only knows Thai letters; the checker has already refused digits and Latin text
    text = "".join(c for c in job["text"].replace("ำ", "ํา") if c in known)
    a = tts.generate(text, sid=0, speed=rate)
    with wave.open(job["out"], "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(a.sample_rate)
        w.writeframes((np.clip(np.array(a.samples), -1, 1) * 32767).astype("<i2").tobytes())
