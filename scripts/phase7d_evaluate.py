"""Validation-only detector and hybrid comparison after the single fine-tune."""

import csv
import hashlib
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
from scripts.predict_waste import WastePredictor
from waste_data import CLASSES, DATA, decode_rgb


ROOT = DATA.parent
OUT = ROOT / "runs/phase7d3"
REPORTS = ROOT / "reports"
OLD_DETECTOR = ROOT / "runs/yolo-phase6a/weights/best.pt"
NEW_DETECTOR = ROOT / "runs/yolo-phase7d/weights/best.pt"
CLASSIFIER = ROOT / "runs/mobilenetv2-phase6b/best.pt"
SETTINGS = [
    ("candidate_20_50", .20, .50, 512, .05),
    ("candidate_25_50", .25, .50, 512, .05),
    ("candidate_30_50", .30, .50, 512, .05),
    ("candidate_25_70", .25, .70, 512, .05),
]


def match(hits, labels):
    used = set()
    pairs = []
    for hit in sorted(hits, key=lambda row: -row["detection_confidence"]):
        choices = [(iou(hit["box_xyxy"], box), index)
                   for index, (_, box) in enumerate(labels) if index not in used]
        if choices:
            overlap, index = max(choices)
            if overlap >= .5:
                used.add(index)
                pairs.append((index, hit))
    return pairs


def summarize(confusion, actual, predicted, matched, image_count):
    correct = sum(confusion[index][index] for index in range(len(CLASSES)))
    total_actual = sum(actual.values())
    total_predicted = sum(predicted.values())
    precision = correct / total_predicted if total_predicted else 0
    recall = correct / total_actual if total_actual else 0
    per_class = {}
    for index, label in enumerate(CLASSES):
        tp = confusion[index][index]
        source_count, prediction_count = actual.get(label, 0), predicted.get(label, 0)
        p = tp / prediction_count if prediction_count else 0
        r = tp / source_count if source_count else 0
        per_class[label] = {"source_boxes": source_count, "predictions": prediction_count,
                            "matched_boxes": sum(confusion[index]), "correct": tp,
                            "end_to_end_precision": p, "end_to_end_recall": r,
                            "end_to_end_f1": 2*p*r/(p+r) if p+r else 0}
    return {"images": image_count, "source_boxes": total_actual, "predictions": total_predicted,
            "matched_boxes": matched, "correct_material_matches": correct,
            "missed_boxes": total_actual - matched, "unmatched_predictions": total_predicted - matched,
            "material_accuracy_on_matched": correct / matched if matched else 0,
            "end_to_end_precision": precision, "end_to_end_recall": recall,
            "end_to_end_f1": 2*precision*recall/(precision+recall) if precision+recall else 0,
            "per_class": per_class, "confusion_matrix": confusion}


def evaluate(predictor, samples, config):
    _, confidence, nms, resolution, padding = config
    confusion = [[0] * len(CLASSES) for _ in CLASSES]
    actual, predicted = Counter(), Counter()
    matched = 0
    matched_ids, correct_ids = set(), set()
    for path, image, labels in samples:
        hits = predictor.predict(image, confidence=confidence, iou=nms,
                                 image_size=resolution, padding=padding)
        actual.update(label for label, _ in labels)
        predicted.update(hit["material"] for hit in hits)
        pairs = match(hits, labels)
        matched += len(pairs)
        for index, hit in pairs:
            source = labels[index][0]
            confusion[CLASSES.index(source)][CLASSES.index(hit["material"])] += 1
            matched_ids.add((path, index))
            if source == hit["material"]:
                correct_ids.add((path, index))
    return summarize(confusion, actual, predicted, matched, len(samples)), matched_ids, correct_ids


def low_confidence_ids(samples):
    """Recreate the Phase 7A set of 553 low-confidence matched candidates."""
    detector = YOLO(str(OLD_DETECTOR))
    low_ids = set()
    for path, image, labels in samples:
        result, = detector.predict(image, conf=.01, imgsz=416, iou=.7, device="cuda:0", verbose=False)
        candidates = []
        for box, score in zip(result.boxes.xyxy.cpu().tolist(), result.boxes.conf.cpu().tolist()):
            left, top, right, bottom = box
            dx, dy = (right-left)*.05, (bottom-top)*.05
            padded = (max(0, math.floor(left-dx)), max(0, math.floor(top-dy)),
                      min(image.width, math.ceil(right+dx)), min(image.height, math.ceil(bottom+dy)))
            candidates.append((padded, score))
        active = sorted(((box, score) for box, score in candidates if score >= .25),
                        key=lambda item: -item[1])
        used = set()
        for box, _ in active:
            choices = [(iou(box, target), index) for index, (_, target) in enumerate(labels)
                       if index not in used]
            if choices:
                overlap, index = max(choices)
                if overlap >= .5:
                    used.add(index)
        for index, (_, box) in enumerate(labels):
            if index in used or max((iou(box, hit) for hit, _ in active), default=0) >= .5:
                continue
            if any(score < .25 and iou(box, hit) >= .5 for hit, score in candidates):
                low_ids.add((path, index))
    return low_ids


def detector_metrics(path, name):
    model = YOLO(str(path))
    metrics = model.val(data=str(DATA / "detection/train.yaml"), split="val", imgsz=512,
                        batch=8, device="cuda:0", plots=True, project=str(OUT),
                        name=name, exist_ok=False)
    return {"precision": float(metrics.box.mp), "recall": float(metrics.box.mr),
            "map50": float(metrics.box.map50), "map50_95": float(metrics.box.map)}


def charts(baseline, selected, sweep, samples, old, new, chosen):
    fig, axis = plt.subplots(figsize=(8, 4), layout="constrained")
    keys = ["end_to_end_precision", "end_to_end_recall", "end_to_end_f1"]
    for shift, (name, row) in zip((-.2, .2), (("baseline", baseline), ("candidate", selected))):
        axis.bar([i + shift for i in range(3)], [row[key] for key in keys], width=.4, label=name)
    axis.set_xticks(range(3), ["Precision", "Recall", "F1"])
    axis.set_ylim(0, 1)
    axis.legend()
    fig.savefig(REPORTS / "phase-7d3-comparison.png", dpi=150)
    plt.close(fig)
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5), layout="constrained")
    for axis, (name, row) in zip(axes, (("baseline", baseline), ("candidate", selected))):
        matrix = row["confusion_matrix"]
        axis.imshow(matrix, cmap="Blues")
        axis.set_title(name + " (matched boxes)")
        axis.set_xticks(range(5), CLASSES, rotation=35, ha="right")
        axis.set_yticks(range(5), CLASSES)
        for y, line in enumerate(matrix):
            for x, value in enumerate(line):
                axis.text(x, y, str(value), ha="center", va="center")
        axis.set_xlabel("Predicted material")
    axes[0].set_ylabel("Verified material")
    fig.savefig(REPORTS / "phase-7d3-confusion.png", dpi=150)
    plt.close(fig)
    fig, axis = plt.subplots(figsize=(8, 4), layout="constrained")
    axis.bar([row["name"] for row in sweep], [row["metrics"]["end_to_end_f1"] for row in sweep])
    axis.tick_params(axis="x", rotation=20)
    axis.set_ylabel("Validation end-to-end F1")
    fig.savefig(REPORTS / "phase-7d3-sweep.png", dpi=150)
    plt.close(fig)
    ordered = sorted(samples, key=lambda item: (len(item[2]), item[0]))
    examples = [ordered[0], ordered[len(ordered)//2], ordered[-2], ordered[-1]]
    for name, predictor, config in (("baseline", old, ("baseline", .25, .50, 416, .05)),
                                    ("candidate", new, chosen)):
        fig, axes = plt.subplots(2, 2, figsize=(11, 8), layout="constrained")
        _, confidence, nms, resolution, padding = config
        for axis, (path, image, labels) in zip(axes.flat, examples):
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
        fig.savefig(REPORTS / f"phase-7d3-predictions-{name}.jpg", dpi=120)
        plt.close(fig)


def main():
    OUT.mkdir(exist_ok=True)
    torch.set_num_threads(2)
    holdout = DATA / "phase7-reserved/manifest.json"
    holdout_hash = hashlib.sha256(holdout.read_bytes()).hexdigest()
    with (DATA / "detection/manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream) if row["split"] == "val"]
    assert len(rows) == 315
    with ZipFile(DATA / "detection_sources/garbage-detection.zip") as archive:
        config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
        names = [name.lower().replace("biodegradable", "organic")
                 for name in yaml.safe_load(archive.read(config))["names"]]
        samples = []
        for row in rows:
            with (DATA / "detection" / row["image"]).open("rb") as stream:
                image = decode_rgb(stream)
            samples.append((row["image"], image, truth(archive, row["member"], names, image.size)))
    detection = {"baseline_512": detector_metrics(OLD_DETECTOR, "baseline-512"),
                 "candidate_512": detector_metrics(NEW_DETECTOR, "candidate-512")}
    old = WastePredictor(CLASSIFIER, OLD_DETECTOR, device="cuda:0")
    new = WastePredictor(CLASSIFIER, NEW_DETECTOR, device="cuda:0")
    baseline, _, _ = evaluate(old, samples, ("baseline", .25, .50, 416, .05))
    sweep = []
    for config in SETTINGS:
        result, matched_ids, correct_ids = evaluate(new, samples, config)
        sweep.append({"name": config[0], "confidence": config[1], "nms_iou": config[2],
                      "resolution": config[3], "padding": config[4], "metrics": result,
                      "matched_ids": matched_ids, "correct_ids": correct_ids})
        print(config[0], result["end_to_end_f1"], flush=True)
    eligible = [row for row in sweep if row["metrics"]["end_to_end_precision"] >= .55
                and row["metrics"]["end_to_end_recall"] >= .45]
    selected = max(eligible, key=lambda row: (row["metrics"]["end_to_end_f1"],
                                            row["metrics"]["end_to_end_recall"])) if eligible else sweep[1]
    low_ids = low_confidence_ids(samples)
    recovered = len(low_ids & selected["matched_ids"])
    recovered_correct = len(low_ids & selected["correct_ids"])
    assert len(low_ids) == 553, f"Phase 7A low-confidence count changed: {len(low_ids)}"
    chosen = next(setting for setting in SETTINGS if setting[0] == selected["name"])
    charts(baseline, selected["metrics"], sweep, samples, old, new, chosen)
    payload = {"split": "val", "images": len(samples), "detection": detection,
               "baseline": baseline, "candidate_selected": selected["metrics"],
               "selected_setting": {"name": selected["name"], "confidence": selected["confidence"],
                                    "nms_iou": selected["nms_iou"], "resolution": selected["resolution"],
                                    "padding": selected["padding"]},
               "low_confidence_cases": len(low_ids), "low_confidence_recovered": recovered,
               "low_confidence_recovered_correct_material": recovered_correct,
               "sweep": [{key: value for key, value in row.items()
                          if key not in ("matched_ids", "correct_ids")} for row in sweep],
               "selection_rule": "maximum validation end-to-end F1 with precision >=.55 and recall >=.45",
               "candidate_promoted": (detection["candidate_512"]["map50_95"] > detection["baseline_512"]["map50_95"]
                                      and selected["metrics"]["end_to_end_f1"] > baseline["end_to_end_f1"]),
               "holdout_sha256_unchanged": holdout_hash == hashlib.sha256(holdout.read_bytes()).hexdigest()}
    (OUT / "comparison.json").write_text(json.dumps(payload, indent=2) + "\n")
    print(json.dumps({key: value for key, value in payload.items()
                      if key not in ("baseline", "candidate_selected", "sweep")}, indent=2), flush=True)


if __name__ == "__main__":
    main()
