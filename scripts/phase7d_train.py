"""One bounded 512px YOLO11n fine-tune from the preserved Phase 6A checkpoint."""

import csv
import hashlib
import json
import os
import subprocess
from pathlib import Path
from time import perf_counter

import torch

from waste_data import DATA


ROOT = DATA.parent
SOURCE = ROOT / "runs/yolo-phase6a/weights/best.pt"
RUN = ROOT / "runs/yolo-phase7d"


def main():
    if RUN.exists():
        raise FileExistsError(RUN)
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA unavailable")
    os.environ.setdefault("YOLO_CONFIG_DIR", str(ROOT / "weights/ultralytics"))
    from ultralytics import YOLO, settings

    settings.update({"sync": False})
    holdout = DATA / "phase7-reserved/manifest.json"
    holdout_hash = hashlib.sha256(holdout.read_bytes()).hexdigest()
    source_hash = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    monitor_path = ROOT / "runs/yolo-phase7d.gpu.csv"
    monitor_path.parent.mkdir(exist_ok=True)
    torch.cuda.reset_peak_memory_stats()
    started = perf_counter()
    with monitor_path.open("w", encoding="utf-8") as handle:
        monitor = subprocess.Popen(
            ["nvidia-smi", "--query-gpu=timestamp,utilization.gpu,memory.used",
             "--format=csv", "-lms", "1000"], stdout=handle, stderr=subprocess.STDOUT)
        try:
            model = YOLO(str(SOURCE))
            if model.names != {0: "waste"}:
                raise ValueError("Unexpected source checkpoint classes")
            metrics = model.train(
                data=str(DATA / "detection/phase7d-train.yaml"),
                project=str(RUN.parent), name=RUN.name, exist_ok=False,
                device=0, amp=False, imgsz=512, batch=8, workers=0, seed=42,
                epochs=20, patience=5, lr0=.001, close_mosaic=5,
                mosaic=.8, hsv_v=.45, scale=.4, translate=.1,
                plots=False, cache=False)
        finally:
            monitor.terminate()
            monitor.wait()
    best = RUN / "weights/best.pt"
    with (RUN / "results.csv").open(newline="", encoding="utf-8") as stream:
        history = list(csv.DictReader(stream))
    score_key = next(key for key in history[0] if key.strip() == "metrics/mAP50-95(B)")
    selected = max(history, key=lambda row: float(row[score_key]))
    summary = {
        "wall_seconds": perf_counter() - started,
        "epochs_completed": len(history), "best_epoch": int(selected[next(k for k in selected if k.strip() == "epoch")]),
        "batch": 8, "imgsz": 512, "patience": 5,
        "gpu": torch.cuda.get_device_name(),
        "peak_torch_allocated_mib": torch.cuda.max_memory_allocated() / 2**20,
        "source_sha256_before": source_hash,
        "source_sha256_after": hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
        "best_sha256": hashlib.sha256(best.read_bytes()).hexdigest(),
        "holdout_sha256_before": holdout_hash,
        "holdout_sha256_after": hashlib.sha256(holdout.read_bytes()).hexdigest(),
        "validation": {key: float(value) for key, value in metrics.results_dict.items()},
    }
    (RUN / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps(summary, indent=2), flush=True)


if __name__ == "__main__":
    main()
