"""Bounded validation-only inference sweep; no training or test-set access."""

import csv
import json
from pathlib import Path
from zipfile import ZipFile

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import torch
import yaml
from PIL import ImageDraw

from scripts.compare_hybrid import score, truth
from scripts.predict_waste import WastePredictor
from waste_data import DATA, decode_rgb


ROOT = DATA.parent
OUT = ROOT / "runs/phase7c"
REPORTS = ROOT / "reports"
CLASSIFIER = ROOT / "runs/mobilenetv2-phase6b/best.pt"
DETECTOR = ROOT / "runs/yolo-phase6a/weights/best.pt"
SETTINGS = [
    ("baseline", .25, .70, 416, .05),
    ("confidence_20", .20, .70, 416, .05),
    ("confidence_30", .30, .70, 416, .05),
    ("nms_50", .25, .50, 416, .05),
    ("nms_85", .25, .85, 416, .05),
    ("resolution_512", .25, .70, 512, .05),
    ("resolution_640", .25, .70, 640, .05),
    ("padding_0", .25, .70, 416, 0),
    ("padding_10", .25, .70, 416, .10),
]


def metrics(total):
    correct, matched, missed, extras = total
    predictions = matched + extras
    source = matched + missed
    precision = correct / predictions if predictions else 0
    recall = correct / source if source else 0
    return {"correct": correct, "matched": matched, "missed": missed,
            "unmatched_predictions": extras, "precision": precision, "recall": recall,
            "f1": 2 * precision * recall / (precision + recall) if precision + recall else 0}


def draw_samples(samples, predictor, settings, filename):
    fig, axes = plt.subplots(2, 2, figsize=(11, 8), layout="constrained")
    _, confidence, nms, resolution, padding = settings
    for axis, (path, image, labels) in zip(axes.flat, samples):
        hits = predictor.predict(image, confidence=confidence, iou=nms,
                                 image_size=resolution, padding=padding)
        canvas = image.copy()
        draw = ImageDraw.Draw(canvas)
        for material, box in labels:
            draw.rectangle(box, outline="lime", width=3)
            draw.text((box[0], max(0, box[1]-13)), material, fill="lime")
        for hit in hits:
            box = hit["box_xyxy"]
            draw.rectangle(box, outline="red", width=2)
            draw.text((box[0], box[1]), hit["material"], fill="red")
        axis.imshow(canvas)
        axis.set_title(Path(path).name, fontsize=8)
        axis.axis("off")
    fig.savefig(REPORTS / filename, dpi=120)
    plt.close(fig)


def main():
    OUT.mkdir(exist_ok=True)
    torch.set_num_threads(2)
    with (DATA / "detection/manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream) if row["split"] == "val"]
    with ZipFile(DATA / "detection_sources/garbage-detection.zip") as archive:
        config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
        names = [name.lower().replace("biodegradable", "organic")
                 for name in yaml.safe_load(archive.read(config))["names"]]
        samples = []
        for row in rows:
            with (DATA / "detection" / row["image"]).open("rb") as stream:
                image = decode_rgb(stream)
            samples.append((row["image"], image, truth(archive, row["member"], names, image.size)))
    predictor = WastePredictor(CLASSIFIER, DETECTOR, device="cuda:0")
    results = []
    for name, confidence, nms, resolution, padding in SETTINGS:
        total = [0, 0, 0, 0]
        for _, image, labels in samples:
            current = score(predictor.predict(image, confidence=confidence, iou=nms,
                                              image_size=resolution, padding=padding), labels)
            total = [a + b for a, b in zip(total, current[:4], strict=True)]
        result = {"name": name, "confidence": confidence, "nms_iou": nms,
                  "resolution": resolution, "padding": padding, **metrics(total)}
        results.append(result)
        print(json.dumps(result), flush=True)
    eligible = [row for row in results if row["precision"] >= .55 and row["recall"] >= .45]
    selected = max(eligible, key=lambda row: (row["f1"], row["recall"])) if eligible else results[0]
    payload = {"split": "val", "images": len(samples),
               "selection_rule": "maximum end-to-end F1 with precision >=0.55 and recall >=0.45 on validation",
               "selected": selected, "results": results}
    (OUT / "sweep.json").write_text(json.dumps(payload, indent=2) + "\n")
    fig, axis = plt.subplots(figsize=(11, 4), layout="constrained")
    for label, shift, key in (("precision", -.25, "precision"), ("recall", 0, "recall"),
                              ("F1", .25, "f1")):
        axis.bar([i + shift for i in range(len(results))], [row[key] for row in results],
                 width=.24, label=label)
    axis.set_xticks(range(len(results)), [row["name"] for row in results], rotation=30, ha="right")
    axis.set_ylim(0, 1)
    axis.legend()
    fig.savefig(REPORTS / "phase-7c-sweep.png", dpi=150)
    plt.close(fig)
    # Fixed validation examples: two crowded, one sparse, one median-count scene.
    ordered = sorted(samples, key=lambda row: (len(row[2]), row[0]))
    examples = [ordered[0], ordered[len(ordered)//2], ordered[-2], ordered[-1]]
    draw_samples(examples, predictor, SETTINGS[0], "phase-7c-baseline.jpg")
    chosen = next(setting for setting in SETTINGS if setting[0] == selected["name"])
    draw_samples(examples, predictor, chosen, "phase-7c-selected.jpg")
    print("Selected", selected["name"], flush=True)


if __name__ == "__main__":
    main()
