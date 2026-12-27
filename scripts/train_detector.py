import argparse
import json
import os
import subprocess
from pathlib import Path
from time import perf_counter

import torch

from waste_data import DATA


ROOT = DATA.parent


def main():
    parser = argparse.ArgumentParser(description="Train YOLO11n on the prepared waste train/validation split.")
    parser.add_argument("--batch", type=int, default=8)
    parser.add_argument("--imgsz", type=int, default=416)
    parser.add_argument("--epochs", type=int, default=18)
    parser.add_argument("--patience", type=int, default=5)
    parser.add_argument("--benchmark", action="store_true")
    parser.add_argument("--name", default=None)
    args = parser.parse_args()
    if not torch.cuda.is_available():
        parser.error("CUDA is unavailable")
    config = ROOT / "weights" / "ultralytics"
    config.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("YOLO_CONFIG_DIR", str(config))
    from ultralytics import YOLO, settings

    settings.update({"sync": False})
    name = args.name or ("yolo-phase4-benchmark" if args.benchmark else "yolo-phase4")
    run = ROOT / "runs" / name
    if run.exists():
        parser.error(f"Output already exists: {run}")
    trace = run.with_suffix(".gpu.csv")
    trace.parent.mkdir(exist_ok=True)
    started = perf_counter()
    torch.cuda.reset_peak_memory_stats()
    with trace.open("w", encoding="utf-8") as handle:
        monitor = subprocess.Popen(
            ["nvidia-smi", "--query-gpu=timestamp,utilization.gpu,memory.used",
             "--format=csv", "-lms", "500"],
            stdout=handle, stderr=subprocess.STDOUT,
        )
        try:
            model = YOLO(str(ROOT / "weights" / "yolo11n.pt"))
            metrics = model.train(
                data=str(DATA / "detection" / "train.yaml"),
                project=str(run.parent), name=name, device=0, amp=False,
                imgsz=args.imgsz, batch=args.batch, workers=0, seed=42,
                epochs=1 if args.benchmark else args.epochs, patience=args.patience,
                fraction=0.10 if args.benchmark else 1.0, plots=False,
                close_mosaic=0 if args.benchmark else 5,
            )
        finally:
            monitor.terminate()
            monitor.wait()
    summary = {
        "wall_seconds": perf_counter() - started,
        "epochs": model.trainer.epoch + 1,
        "batch": args.batch,
        "imgsz": args.imgsz,
        "gpu": torch.cuda.get_device_name(),
        "peak_torch_allocated_mib": torch.cuda.max_memory_allocated() / 2**20,
        "validation": {key: float(value) for key, value in metrics.results_dict.items()},
    }
    (run / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps(summary), flush=True)


if __name__ == "__main__":
    main()
