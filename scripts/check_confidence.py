import csv
import json
import os
import random
from pathlib import Path

import torch

from scripts.predict_waste import DETECTOR
from waste_data import DATA, decode_rgb


def main():
    torch.set_num_threads(2)
    with (DATA / "detection" / "manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream) if row["split"] == "val"]
    sample = random.Random(42).sample(rows, 20)
    config = DATA.parent / "weights" / "ultralytics"
    config.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("YOLO_CONFIG_DIR", str(config))
    from ultralytics import YOLO

    detector = YOLO(str(DETECTOR))
    result = []
    for row in sample:
        with (DATA / "detection" / row["image"]).open("rb") as stream:
            image = decode_rgb(stream)
        loose, = detector.predict(image, conf=0.25, imgsz=416, device="cpu", verbose=False)
        strict, = detector.predict(image, conf=0.5, imgsz=416, device="cpu", verbose=False)
        result.append((len(loose.boxes), len(strict.boxes)))
    assert all(strict <= loose for loose, strict in result)
    summary = {
        "images": len(result),
        "detections_at_0.25": sum(loose for loose, _ in result),
        "detections_at_0.50": sum(strict for _, strict in result),
        "images_with_no_detections_at_0.25": sum(loose == 0 for loose, _ in result),
        "images_with_no_detections_at_0.50": sum(strict == 0 for _, strict in result),
    }
    output = DATA.parent / "runs" / "phase5" / "confidence.json"
    output.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary))


if __name__ == "__main__":
    main()
