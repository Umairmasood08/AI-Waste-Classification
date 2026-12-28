"""Review suspicious annotations and make a training-only paper sampling list."""

import csv
import hashlib
import json
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import torch
import yaml
from PIL import Image, ImageDraw
from ultralytics import YOLO

from scripts.compare_hybrid import truth
from scripts.evaluate_phase5 import iou
from waste_data import CLASSES, DATA, decode_rgb


ROOT = DATA.parent
OUT = ROOT / "runs/phase7d1"
REPORTS = ROOT / "reports"


def sheet(items, path):
    canvas = Image.new("RGB", (1200, 2 * 330), "white")
    draw = ImageDraw.Draw(canvas)
    for index, (caption, image) in enumerate(items[:8]):
        image.thumbnail((290, 300))
        x, y = index % 4 * 300, index // 4 * 330
        canvas.paste(image, (x, y))
        draw.text((x, y + 305), caption[:42], fill="black")
    canvas.save(path, quality=90)


def main():
    OUT.mkdir(exist_ok=True)
    torch.set_num_threads(2)
    holdout = DATA / "phase7-reserved/manifest.json"
    holdout_hash = hashlib.sha256(holdout.read_bytes()).hexdigest()
    with (DATA / "detection/manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = list(csv.DictReader(stream))
    train = [row for row in rows if row["split"] == "train"]
    validation = [row for row in rows if row["split"] == "val"]
    before = Counter()
    after = Counter()
    repeats = []
    bright = 0
    train_examples = []
    disputed = []
    with ZipFile(DATA / "detection_sources/garbage-detection.zip") as archive:
        config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
        names = [name.lower().replace("biodegradable", "organic")
                 for name in yaml.safe_load(archive.read(config))["names"]]
        for row in train:
            path = DATA / "detection" / row["image"]
            with path.open("rb") as stream:
                image = decode_rgb(stream)
            if row["archive"] != "garbage-detection.zip":
                repeats.append(str(path.resolve()))
                continue
            labels = truth(archive, row["member"], names, image.size)
            counts = Counter(label for label, _ in labels)
            before.update(counts)
            after.update(counts)
            repeats.append(str(path.resolve()))
            if counts["paper"] and not counts["organic"]:
                repeats.append(str(path.resolve()))
                after.update(counts)
            gray = image.convert("L").resize((64, 64))
            mean = sum(gray.getdata()) / (64 * 64)
            if mean > 220:
                bright += 1
                if len(train_examples) < 8:
                    marked = image.copy()
                    draw = ImageDraw.Draw(marked)
                    for label, box in labels:
                        draw.rectangle(box, outline="lime", width=3)
                        draw.text((box[0], max(0, box[1] - 13)), label, fill="lime")
                    train_examples.append((f"{path.name}: bright {mean:.0f}", marked))
        model = YOLO(str(ROOT / "runs/yolo-phase6a/weights/best.pt"))
        for row in validation:
            path = DATA / "detection" / row["image"]
            with path.open("rb") as stream:
                image = decode_rgb(stream)
            labels = truth(archive, row["member"], names, image.size)
            result, = model.predict(image, conf=.25, imgsz=416, iou=.7,
                                    device="cuda:0", verbose=False)
            for box, score in zip(result.boxes.xyxy.cpu().tolist(), result.boxes.conf.cpu().tolist()):
                best = max((iou(box, target) for _, target in labels), default=0)
                if best < .1 and score >= .35:
                    disputed.append((score, path.name, image.copy(), box, labels))
    disputed.sort(key=lambda item: (-item[0], item[1]))
    disputed_examples = []
    for score, name, image, box, labels in disputed[:8]:
        draw = ImageDraw.Draw(image)
        for label, target in labels:
            draw.rectangle(target, outline="lime", width=3)
            draw.text((target[0], max(0, target[1] - 13)), label, fill="lime")
        draw.rectangle(box, outline="red", width=3)
        disputed_examples.append((f"{name}: candidate {score:.2f}", image))
    sheet(train_examples, REPORTS / "phase-7d1-bright-review.jpg")
    sheet(disputed_examples, REPORTS / "phase-7d1-disputed-review.jpg")
    train_list = DATA / "detection/phase7d-train.txt"
    train_list.write_text("\n".join(repeats) + "\n")
    config = yaml.safe_load((DATA / "detection/train.yaml").read_text())
    config["train"] = str(train_list.resolve())
    (DATA / "detection/phase7d-train.yaml").write_text(yaml.safe_dump(config, sort_keys=False))
    summary = {"train_images": len(train), "training_list_entries": len(repeats),
               "paper_image_repeats": len(repeats) - len(train),
               "bright_primary_train_images": bright, "source_boxes_before": dict(before),
               "effective_source_box_exposure_after": dict(after),
               "disputed_validation_predictions_reviewed": len(disputed_examples),
               "verified_annotation_corrections": 0,
               "holdout_manifest_sha256": holdout_hash,
               "rule": "repeat paper-containing training images once when they have no organic box; no image files copied"}
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    fig, axis = plt.subplots(figsize=(8, 4), layout="constrained")
    x = range(len(CLASSES))
    axis.bar([i - .2 for i in x], [before[label] for label in CLASSES], width=.4, label="original")
    axis.bar([i + .2 for i in x], [after[label] for label in CLASSES], width=.4, label="sampled exposure")
    axis.set_xticks(list(x), CLASSES)
    axis.set_ylabel("Training box exposure per epoch")
    axis.legend()
    fig.savefig(REPORTS / "phase-7d1-sampling.png", dpi=150)
    plt.close(fig)
    print(json.dumps(summary, indent=2), flush=True)


if __name__ == "__main__":
    main()
