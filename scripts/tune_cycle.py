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
CLASSIFIER = ROOT / "runs/mobilenetv2-phase6b/best.pt"
DETECTOR = ROOT / "runs/yolo-phase6a/weights/best.pt"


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
    predictor = WastePredictor(CLASSIFIER, DETECTOR)
    results = []
    for confidence, padding in ((0.15, 0.05), (0.25, 0.05), (0.35, 0.05),
                                (0.25, 0.0), (0.25, 0.10)):
        totals = [0, 0, 0, 0]
        for image, annotations in samples:
            result = score(predictor.predict(image, confidence=confidence, padding=padding), annotations)
            totals = [a + b for a, b in zip(totals, result[:4], strict=True)]
        correct, matched, missed, extras = totals
        precision = correct / (correct + extras + matched - correct)
        recall = correct / (matched + missed)
        f1 = 2 * precision * recall / (precision + recall)
        item = {"confidence": confidence, "padding": padding, "correct": correct,
                "matched": matched, "missed": missed, "false_positives": extras,
                "precision": precision, "recall": recall, "f1": f1}
        results.append(item)
        print(json.dumps(item), flush=True)
    selected = max(results, key=lambda row: (row["f1"], row["recall"]))
    (ROOT / "runs/cycle-tuning.json").write_text(json.dumps({
        "selection_metric": "end-to-end validation F1",
        "selected": selected, "results": results,
    }, indent=2) + "\n")


if __name__ == "__main__":
    main()
