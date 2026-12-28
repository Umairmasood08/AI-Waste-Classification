"""Validation-only detector failure taxonomy for the preserved hybrid pipeline."""

import csv
import json
import math
from collections import Counter, defaultdict
from pathlib import Path
from zipfile import ZipFile

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import torch
import yaml
from PIL import ImageDraw
from ultralytics import YOLO

from scripts.compare_hybrid import truth
from scripts.evaluate_phase5 import iou
from waste_data import CLASSES, DATA, decode_rgb


ROOT = DATA.parent
OUT = ROOT / "runs/phase7a"
REPORTS = ROOT / "reports"


def padded(box, size):
    left, top, right, bottom = box
    dx, dy = (right - left) * .05, (bottom - top) * .05
    return (max(0, math.floor(left - dx)), max(0, math.floor(top - dy)),
            min(size[0], math.ceil(right + dx)), min(size[1], math.ceil(bottom + dy)))


def main():
    OUT.mkdir(exist_ok=True)
    torch.set_num_threads(2)
    with (DATA / "detection/manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream) if row["split"] == "val"]
    model = YOLO(str(ROOT / "runs/yolo-phase6a/weights/best.pt"))
    counts = Counter()
    material = defaultdict(Counter)
    sizes = defaultdict(Counter)
    crowded = defaultdict(Counter)
    confidence = defaultdict(list)
    examples = []
    with ZipFile(DATA / "detection_sources/garbage-detection.zip") as archive:
        config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
        names = [name.lower().replace("biodegradable", "organic")
                 for name in yaml.safe_load(archive.read(config))["names"]]
        for row in rows:
            with (DATA / "detection" / row["image"]).open("rb") as stream:
                image = decode_rgb(stream)
            labels = truth(archive, row["member"], names, image.size)
            image_example_count = 0
            result, = model.predict(image, conf=.01, imgsz=416, iou=.7,
                                    device="cuda:0", verbose=False)
            candidates = [(padded(box, image.size), score) for box, score in
                          zip(result.boxes.xyxy.cpu().tolist(), result.boxes.conf.cpu().tolist())]
            active = sorted(((box, score) for box, score in candidates if score >= .25),
                            key=lambda pair: -pair[1])
            used = set()
            for box, score in active:
                choices = [(iou(box, target), index) for index, (_, target) in enumerate(labels)
                           if index not in used]
                if choices:
                    overlap, index = max(choices)
                    if overlap >= .5:
                        used.add(index)
                        confidence["matched"].append(score)
                        continue
                best = max((iou(box, target) for _, target in labels), default=0)
                reason = "localization/duplicate" if best >= .1 else "background/possible missing label"
                counts[reason] += 1
                confidence["unmatched_prediction"].append(score)
            for index, (label, box) in enumerate(labels):
                width, height = image.size
                frac = (box[2] - box[0]) * (box[3] - box[1]) / (width * height)
                bucket = "small <1%" if frac < .01 else "medium 1-10%" if frac < .1 else "large >=10%"
                overlap_other = max((iou(box, other) for j, (_, other) in enumerate(labels)
                                     if j != index), default=0)
                crowd = "overlapping objects" if overlap_other >= .1 else "isolated objects"
                if index in used:
                    reason = "matched"
                else:
                    best_active = max((iou(box, hit) for hit, _ in active), default=0)
                    low = [score for hit, score in candidates if score < .25 and iou(box, hit) >= .5]
                    if best_active >= .5:
                        reason = "duplicate/assignment"
                    elif low:
                        reason = "below confidence threshold"
                        confidence["low_confidence_miss"].append(max(low))
                    elif best_active >= .1:
                        reason = "poor localization"
                    else:
                        reason = "no nearby detection"
                    if len(examples) < 8 and image_example_count < 1 and reason in ("poor localization", "no nearby detection"):
                        canvas = image.copy()
                        draw = ImageDraw.Draw(canvas)
                        draw.rectangle(box, outline="lime", width=4)
                        for hit, score in active:
                            draw.rectangle(hit, outline="red", width=2)
                        canvas.thumbnail((500, 400))
                        examples.append((reason, row["image"], canvas))
                        image_example_count += 1
                counts[reason] += 1
                material[label][reason] += 1
                sizes[bucket][reason] += 1
                crowded[crowd][reason] += 1
    summary = {"split": "val", "images": len(rows), "ground_truth_boxes": sum(sum(v.values()) for v in material.values()),
               "failure_counts": dict(counts), "by_material": {k: dict(v) for k, v in material.items()},
               "by_size": {k: dict(v) for k, v in sizes.items()},
               "by_crowding_proxy": {k: dict(v) for k, v in crowded.items()},
               "confidence": {k: {"count": len(v), "median": float(sorted(v)[len(v)//2]) if v else None}
                              for k, v in confidence.items()},
               "method": "IoU 0.5 one-to-one; box area <1% defines small; overlap with another annotation >=0.1 is a crowding proxy"}
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    labels = ["below confidence threshold", "poor localization", "no nearby detection", "duplicate/assignment"]
    fig, axis = plt.subplots(figsize=(8, 4), layout="constrained")
    axis.bar(labels, [counts[key] for key in labels])
    axis.set_ylabel("Unmatched source boxes")
    axis.tick_params(axis="x", rotation=20)
    fig.savefig(REPORTS / "phase-7a-causes.png", dpi=150)
    plt.close(fig)
    fig, axis = plt.subplots(figsize=(7, 4), layout="constrained")
    for key in ("matched", "unmatched_prediction", "low_confidence_miss"):
        if confidence[key]:
            axis.hist(confidence[key], bins=20, range=(0, 1), alpha=.5, label=key)
    axis.set(xlabel="YOLO confidence", ylabel="Prediction count")
    axis.legend()
    fig.savefig(REPORTS / "phase-7a-confidence.png", dpi=150)
    plt.close(fig)
    fig, axes = plt.subplots(2, 4, figsize=(13, 6), layout="constrained")
    for axis, (reason, path, image) in zip(axes.flat, examples):
        axis.imshow(image)
        axis.set_title(f"{reason}: {Path(path).name}", fontsize=8)
        axis.axis("off")
    fig.savefig(REPORTS / "phase-7a-missed-examples.jpg", dpi=120)
    plt.close(fig)
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
