import csv
import json
from pathlib import Path
from zipfile import ZipFile

import torch
import yaml

from scripts.compare_hybrid import truth, score
from scripts.predict_waste import WastePredictor
from waste_data import DATA, decode_rgb


ROOT = DATA.parent
DETECTOR = ROOT / "runs/yolo-phase6a/weights/best.pt"
CLASSIFIERS = {
    "existing": ROOT / "runs/mobilenetv2-phase6b/best.pt",
    "candidate": ROOT / "runs/mobilenetv2-detector-crops/best.pt",
}


def main():
    torch.set_num_threads(2)
    with (DATA / "detection/manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream) if row["split"] == "val"]
    with ZipFile(DATA / "detection_sources/garbage-detection.zip") as archive:
        config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
        names = [name.lower().replace("biodegradable", "organic") for name in yaml.safe_load(archive.read(config))["names"]]
        samples = []
        for row in rows:
            with (DATA / "detection" / row["image"]).open("rb") as stream:
                image = decode_rgb(stream)
            samples.append((image, truth(archive, row["member"], names, image.size)))
    output = {}
    for label, checkpoint in CLASSIFIERS.items():
        predictor = WastePredictor(checkpoint, DETECTOR)
        total = [0, 0, 0, 0]
        for image, annotations in samples:
            result = score(predictor.predict(image, padding=0.05), annotations)
            total = [a + b for a, b in zip(total, result[:4], strict=True)]
        correct, matched, missed, extras = total
        output[label] = {"correct": correct, "matched": matched, "missed": missed,
                         "extras": extras, "correct_per_source_box": correct / (matched + missed)}
        print(label, output[label], flush=True)
    path = ROOT / "runs/mobilenetv2-detector-crops/validation_hybrid.json"
    path.write_text(json.dumps(output, indent=2) + "\n")


if __name__ == "__main__":
    main()
