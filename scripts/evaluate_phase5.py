import csv
import hashlib
import json
import random
import time
from collections import Counter
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import torch
import yaml
from PIL import Image, ImageDraw, ImageEnhance

from scripts.predict_waste import CLASSIFIER, DETECTOR, WastePredictor
from waste_data import CLASSES, DATA, decode_rgb


ROOT = DATA.parent
OUT = ROOT / "runs" / "phase5"
REPORTS = ROOT / "reports"


def iou(a, b):
    x1, y1 = max(a[0], b[0]), max(a[1], b[1])
    x2, y2 = min(a[2], b[2]), min(a[3], b[3])
    area = max(0, x2 - x1) * max(0, y2 - y1)
    if not area:
        return 0
    size_a = (a[2] - a[0]) * (a[3] - a[1])
    size_b = (b[2] - b[0]) * (b[3] - b[1])
    return area / (size_a + size_b - area)


def source_boxes(archive, member, names, size):
    path = PurePosixPath(member)
    label = path.parent.parent / "labels" / path.with_suffix(".txt").name
    result = []
    for line in archive.read(str(label)).decode("utf-8-sig").splitlines():
        index, x, y, w, h = map(float, line.split())
        material = names[int(index)]
        if material not in CLASSES:
            continue
        width, height = size
        result.append((material, (
            (x - w / 2) * width, (y - h / 2) * height,
            (x + w / 2) * width, (y + h / 2) * height,
        )))
    return result


def score_materials(predictor, rows, archive, names):
    confusion = [[0] * len(CLASSES) for _ in CLASSES]
    matched, ground_truth, detections = 0, 0, 0
    examples = []
    for row in rows:
        with (DATA / "detection" / row["image"]).open("rb") as stream:
            image = decode_rgb(stream)
        truth = source_boxes(archive, row["member"], names, image.size)
        predicted = predictor.predict(image)
        ground_truth += len(truth)
        detections += len(predicted)
        used = set()
        for hit in sorted(predicted, key=lambda item: -item["detection_confidence"]):
            choices = [
                (iou(hit["box_xyxy"], box), index)
                for index, (_, box) in enumerate(truth) if index not in used
            ]
            if not choices:
                continue
            overlap, index = max(choices)
            if overlap < 0.5:
                continue
            used.add(index)
            actual = CLASSES.index(truth[index][0])
            predicted_class = CLASSES.index(hit["material"])
            confusion[actual][predicted_class] += 1
            matched += 1
        if len(examples) < 8:
            examples.append((row["image"], image, predicted, truth))
    return confusion, matched, ground_truth, detections, examples


def plot_confusion(matrix):
    fig, axis = plt.subplots(figsize=(6, 5), layout="constrained")
    axis.imshow(matrix, cmap="Blues")
    axis.set_xticks(range(len(CLASSES)), CLASSES, rotation=35, ha="right")
    axis.set_yticks(range(len(CLASSES)), CLASSES)
    axis.set_xlabel("Predicted material")
    axis.set_ylabel("Verified source material")
    for y, row in enumerate(matrix):
        for x, value in enumerate(row):
            axis.text(x, y, str(value), ha="center", va="center")
    fig.savefig(REPORTS / "phase-5-material-confusion.png", dpi=150)
    plt.close(fig)


def save_samples(examples):
    sheet = Image.new("RGB", (880, 2 * 285), "white")
    for index, (name, image, predictions, truth) in enumerate(examples[:4]):
        draw_image = image.copy()
        draw = ImageDraw.Draw(draw_image)
        for material, box in truth:
            draw.rectangle(box, outline="lime", width=3)
            draw.text((box[0], max(0, box[1] - 13)), material, fill="lime")
        for hit in predictions:
            box = hit["box_xyxy"]
            draw.rectangle(box, outline="red", width=2)
            draw.text((box[0], box[1]), hit["material"], fill="red")
        draw_image.thumbnail((430, 270))
        x = (index % 2) * 440
        y = (index // 2) * 285
        sheet.paste(draw_image, (x, y))
        ImageDraw.Draw(sheet).text((x, y + 270), PurePosixPath(name).name, fill="black")
    sheet.save(REPORTS / "phase-5-predictions.jpg", quality=88)


def timing(predictor, images, device):
    for image in images[:2]:
        predictor.predict(image)
    if device == "cuda:0":
        torch.cuda.synchronize()
    start = time.perf_counter()
    for image in images:
        predictor.predict(image)
    if device == "cuda:0":
        torch.cuda.synchronize()
    return 1000 * (time.perf_counter() - start) / len(images)


def main():
    OUT.mkdir(exist_ok=True)
    REPORTS.mkdir(exist_ok=True)
    torch.set_num_threads(2)
    classifier_hash = hashlib.sha256(CLASSIFIER.read_bytes()).hexdigest()
    detector_hash = hashlib.sha256(DETECTOR.read_bytes()).hexdigest()
    manifest = DATA / "detection" / "manifest.csv"
    with manifest.open(newline="", encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream) if row["split"] == "test"]
    assert len(rows) == 315
    source = DATA / "detection_sources" / "garbage-detection.zip"
    with ZipFile(source) as archive:
        config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
        names = [name.lower().replace("biodegradable", "organic") for name in yaml.safe_load(archive.read(config))["names"]]
        predictor = WastePredictor(detector=DETECTOR)
        matrix, matched, truth_count, detection_count, examples = score_materials(
            predictor, rows, archive, names,
        )

    plot_confusion(matrix)
    save_samples(examples)
    matched_accuracy = sum(matrix[index][index] for index in range(len(CLASSES))) / matched

    rng = random.Random(42)
    timed_rows = rng.sample(rows, 20)
    images = []
    for row in timed_rows:
        with (DATA / "detection" / row["image"]).open("rb") as stream:
            images.append(decode_rgb(stream))
    cpu_classifier = WastePredictor()
    gpu_classifier = WastePredictor(device="cuda:0")
    gpu_hybrid = WastePredictor(detector=DETECTOR, device="cuda:0")
    bright = ImageEnhance.Brightness(images[0]).enhance(1.5)
    dim = ImageEnhance.Brightness(images[0]).enhance(0.5)
    lighting = {
        "bright": len(predictor.predict(bright)),
        "dim": len(predictor.predict(dim)),
    }
    results = {
        "matched_material_accuracy": matched_accuracy,
        "matched_boxes": matched,
        "verified_source_boxes": truth_count,
        "predicted_boxes": detection_count,
        "material_confusion": matrix,
        "timing_ms_per_image": {
            "classifier_cpu": timing(cpu_classifier, images, "cpu"),
            "classifier_gpu": timing(gpu_classifier, images, "cuda:0"),
            "hybrid_cpu": timing(predictor, images, "cpu"),
            "hybrid_gpu": timing(gpu_hybrid, images, "cuda:0"),
        },
        "lighting_probe_detections": lighting,
        "classifier_sha256": classifier_hash,
        "detector_sha256": detector_hash,
        "detection_manifest_sha256": hashlib.sha256(manifest.read_bytes()).hexdigest(),
    }
    (OUT / "evaluation.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    assert hashlib.sha256(CLASSIFIER.read_bytes()).hexdigest() == classifier_hash
    assert hashlib.sha256(DETECTOR.read_bytes()).hexdigest() == detector_hash
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
