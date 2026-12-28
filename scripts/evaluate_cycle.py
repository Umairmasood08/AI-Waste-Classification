"""One fixed-test comparison after validation-only configuration selection."""

import csv
import json
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import torch
import yaml
from PIL import ImageDraw

from scripts.compare_hybrid import CLASSIFIERS, DETECTORS, truth
from scripts.evaluate_phase5 import iou
from scripts.predict_waste import WastePredictor
from waste_data import CLASSES, DATA, decode_rgb


ROOT = DATA.parent
REPORTS = ROOT / "reports"


def evaluate(name, rows, archive, names, detector, classifier, confidence, padding):
    predictor = WastePredictor(CLASSIFIERS[classifier], DETECTORS[detector], device="cuda:0")
    confusion = [[0 for _ in CLASSES] for _ in CLASSES]
    actual = Counter()
    predicted = Counter()
    matches = 0
    examples = []
    for row in rows:
        with (DATA / "detection" / row["image"]).open("rb") as stream:
            image = decode_rgb(stream)
        labels = truth(archive, row["member"], names, image.size)
        hits = predictor.predict(image, confidence=confidence, padding=padding)
        actual.update(label for label, _ in labels)
        predicted.update(hit["material"] for hit in hits)
        used = set()
        for hit in sorted(hits, key=lambda item: -item["detection_confidence"]):
            choices = [(iou(hit["box_xyxy"], box), index)
                       for index, (_, box) in enumerate(labels) if index not in used]
            if choices:
                overlap, index = max(choices)
                if overlap >= 0.5:
                    used.add(index)
                    matches += 1
                    confusion[CLASSES.index(labels[index][0])][CLASSES.index(hit["material"])] += 1
        if len(examples) < 4:
            examples.append((row["image"], image, hits, labels))
    correct = sum(confusion[index][index] for index in range(len(CLASSES)))
    total_actual = sum(actual.values())
    total_predicted = sum(predicted.values())
    precision = correct / total_predicted if total_predicted else 0
    recall = correct / total_actual if total_actual else 0
    per_class = {}
    for index, label in enumerate(CLASSES):
        tp = confusion[index][index]
        p = tp / predicted[label] if predicted[label] else 0
        r = tp / actual[label] if actual[label] else 0
        per_class[label] = {"ground_truth": actual[label], "predictions": predicted[label],
                            "true_positive": tp, "precision": p, "recall": r,
                            "f1": 2 * p * r / (p + r) if p + r else 0}
    result = {"configuration": name, "detector": detector, "classifier": classifier,
              "confidence": confidence, "padding": padding, "images": len(rows),
              "ground_truth_boxes": total_actual, "predictions": total_predicted,
              "matched_boxes": matches, "correct_material_matches": correct,
              "classification_accuracy_on_matched_boxes": correct / matches if matches else 0,
              "end_to_end_precision": precision, "end_to_end_recall": recall,
              "end_to_end_f1": 2 * precision * recall / (precision + recall) if precision + recall else 0,
              "per_class": per_class, "confusion_matrix": confusion,
              "missed_boxes": total_actual - matches, "unmatched_predictions": total_predicted - matches}
    return result, examples


def figures(results, examples):
    keys = ["classification_accuracy_on_matched_boxes", "end_to_end_precision",
            "end_to_end_recall", "end_to_end_f1"]
    fig, axis = plt.subplots(figsize=(8, 4), layout="constrained")
    x = range(len(keys))
    for shift, (name, result) in zip((-0.18, 0.18), results.items()):
        axis.bar([i + shift for i in x], [result[key] for key in keys], width=0.36, label=name)
    axis.set_xticks(list(x), ["Crop accuracy", "Precision", "Recall", "F1"])
    axis.set_ylim(0, 1)
    axis.legend()
    fig.savefig(REPORTS / "cycle-before-after.png", dpi=160)
    plt.close(fig)
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5), layout="constrained")
    for axis, (name, result) in zip(axes, results.items()):
        matrix = result["confusion_matrix"]
        axis.imshow(matrix, cmap="Blues")
        axis.set_title(name + " (matched boxes only)")
        axis.set_xticks(range(5), CLASSES, rotation=35, ha="right")
        axis.set_yticks(range(5), CLASSES)
        for y, row in enumerate(matrix):
            for x, value in enumerate(row):
                axis.text(x, y, str(value), ha="center", va="center")
        axis.set_xlabel("Predicted")
    axes[0].set_ylabel("Verified material")
    fig.savefig(REPORTS / "cycle-confusion.png", dpi=160)
    plt.close(fig)
    for name, items in examples.items():
        fig, axes = plt.subplots(2, 2, figsize=(10, 8), layout="constrained")
        for axis, (path, image, hits, labels) in zip(axes.flat, items):
            canvas = image.copy()
            draw = ImageDraw.Draw(canvas)
            for material, box in labels:
                draw.rectangle(box, outline="lime", width=3)
                draw.text((box[0], max(0, box[1] - 13)), material, fill="lime")
            for hit in hits:
                box = hit["box_xyxy"]
                draw.rectangle(box, outline="red", width=2)
                draw.text((box[0], box[1]), hit["material"], fill="red")
            axis.imshow(canvas)
            axis.set_title(Path(path).name, fontsize=8)
            axis.axis("off")
        fig.savefig(REPORTS / f"cycle-predictions-{name}.jpg", dpi=120)
        plt.close(fig)
    history = json.loads((ROOT / "runs/mobilenetv2-detector-crops/history.json").read_text())
    fig, axis = plt.subplots(figsize=(7, 4), layout="constrained")
    axis.plot([row["epoch"] for row in history],
              [row["validation"]["macro_f1"] for row in history], marker="o", label="Candidate")
    axis.axhline(0.742087, color="tab:orange", linestyle="--", label="Existing checkpoint")
    axis.set(xlabel="Epoch", ylabel="Validation crop macro-F1", xticks=[1, 2, 3])
    axis.legend()
    fig.savefig(REPORTS / "cycle-training-curve.png", dpi=160)
    plt.close(fig)
    tuning = json.loads((ROOT / "runs/cycle-tuning.json").read_text())["results"]
    fig, axis = plt.subplots(figsize=(8, 4), layout="constrained")
    axis.bar([f"{row['confidence']:.2f} / {row['padding']:.2f}" for row in tuning],
             [row["f1"] for row in tuning])
    axis.set(xlabel="Confidence / crop padding", ylabel="Validation end-to-end F1", ylim=(0, 0.65))
    fig.savefig(REPORTS / "cycle-validation-sweep.png", dpi=160)
    plt.close(fig)


def main():
    torch.set_num_threads(2)
    REPORTS.mkdir(exist_ok=True)
    selected = json.loads((ROOT / "runs/cycle-tuning.json").read_text())["selected"]
    with (DATA / "detection/manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream) if row["split"] == "test"]
    assert len(rows) == 315
    results, examples = {}, {}
    with ZipFile(DATA / "detection_sources/garbage-detection.zip") as archive:
        config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
        names = [name.lower().replace("biodegradable", "organic")
                 for name in yaml.safe_load(archive.read(config))["names"]]
        configurations = [("before", "original", "original", 0.25, 0.0),
                          ("after", "extended", "crop_aware", selected["confidence"], selected["padding"])]
        for name, detector, classifier, confidence, padding in configurations:
            results[name], examples[name] = evaluate(name, rows, archive, names, detector,
                                                       classifier, confidence, padding)
            print(json.dumps({key: value for key, value in results[name].items()
                              if key not in ("per_class", "confusion_matrix")}), flush=True)
    (ROOT / "runs/cycle-test.json").write_text(json.dumps(results, indent=2) + "\n")
    figures(results, examples)


if __name__ == "__main__":
    main()
