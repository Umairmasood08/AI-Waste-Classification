import csv
import hashlib
import json
import random
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import torch
import yaml

from scripts.evaluate_phase5 import iou
from scripts.predict_waste import WastePredictor
from waste_data import CLASSES, DATA, decode_rgb


ROOT = DATA.parent
OUT = ROOT / "runs" / "phase6c"
DETECTORS = {
    "original": ROOT / "runs/yolo-phase4/weights/best.pt",
    "extended": ROOT / "runs/yolo-phase6a/weights/best.pt",
}
CLASSIFIERS = {
    "original": ROOT / "runs/mobilenetv2-phase3/fine-tune.pt",
    "crop_aware": ROOT / "runs/mobilenetv2-phase6b/best.pt",
}


def truth(archive, member, names, size):
    path = PurePosixPath(member)
    labels = path.parent.parent / "labels" / path.with_suffix(".txt").name
    result = []
    for line in archive.read(str(labels)).decode().splitlines():
        index, x, y, w, h = map(float, line.split())
        label = names[int(index)]
        if label not in CLASSES:
            continue
        width, height = size
        result.append((label, ((x - w / 2) * width, (y - h / 2) * height,
                               (x + w / 2) * width, (y + h / 2) * height)))
    return result


def score(predictions, labels):
    matched = correct = 0
    used = set()
    errors = []
    for hit in sorted(predictions, key=lambda row: -row["detection_confidence"]):
        candidates = [
            (iou(hit["box_xyxy"], box), index)
            for index, (_, box) in enumerate(labels) if index not in used
        ]
        if not candidates:
            errors.append(("extra", hit["material"]))
            continue
        overlap, index = max(candidates)
        if overlap < 0.5:
            errors.append(("extra", hit["material"]))
            continue
        used.add(index)
        matched += 1
        correct += hit["material"] == labels[index][0]
        if hit["material"] != labels[index][0]:
            errors.append((labels[index][0], hit["material"]))
    missed = len(labels) - matched
    return correct, matched, missed, len(predictions) - matched, errors


def main():
    OUT.mkdir(exist_ok=True)
    torch.set_num_threads(2)
    with (DATA / "detection/manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream) if row["split"] == "val"]
    assert len(rows) == 315
    archive = ZipFile(DATA / "detection_sources/garbage-detection.zip")
    config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
    names = [name.lower().replace("biodegradable", "organic") for name in yaml.safe_load(archive.read(config))["names"]]
    samples = []
    for row in rows:
        with (DATA / "detection" / row["image"]).open("rb") as stream:
            image = decode_rgb(stream)
        samples.append((row["image"], image, truth(archive, row["member"], names, image.size)))
    archive.close()

    configurations = [
        ("baseline", "original", "original", 0.25, 0.0, 0.7),
        ("crop_aware", "extended", "crop_aware", 0.25, 0.0, 0.7),
        ("padding_05", "extended", "crop_aware", 0.25, 0.05, 0.7),
        ("padding_10", "extended", "crop_aware", 0.25, 0.10, 0.7),
        ("confidence_40", "extended", "crop_aware", 0.40, 0.05, 0.7),
        ("nms_50", "extended", "crop_aware", 0.25, 0.05, 0.5),
    ]
    results = []
    for name, detector, classifier, confidence, padding, nms in configurations:
        predictor = WastePredictor(CLASSIFIERS[classifier], DETECTORS[detector])
        totals = [0, 0, 0, 0]
        examples = []
        for path, image, labels in samples:
            hits = predictor.predict(image, confidence=confidence, padding=padding, iou=nms)
            current = score(hits, labels)
            totals = [a + b for a, b in zip(totals, current[:4], strict=True)]
            if len(examples) < 6 and current[4]:
                examples.append({"image": path, "errors": current[4][:5]})
        correct, matched, missed, false_positives = totals
        result = {
            "configuration": name, "detector": detector, "classifier": classifier,
            "confidence": confidence, "padding": padding, "nms_iou": nms,
            "correct_material_matches": correct, "matched": matched,
            "missed": missed, "false_positives": false_positives,
            "material_accuracy_on_matched": correct / matched if matched else 0,
            "material_recall_on_source_boxes": correct / (matched + missed),
            "examples": examples,
        }
        results.append(result)
        print(json.dumps({key: value for key, value in result.items() if key != "examples"}), flush=True)

    selected = max(
        (row for row in results if row["configuration"] != "baseline"),
        key=lambda row: (row["material_recall_on_source_boxes"],
                         -row["false_positives"], row["material_accuracy_on_matched"]),
    )
    payload = {
        "selection_rule": "validation material-correct matches per source box, then fewer false positives",
        "selected": selected["configuration"], "results": results,
        "checkpoint_sha256": {
            name: hashlib.sha256(path.read_bytes()).hexdigest()
            for name, path in {**{f"detector_{k}": v for k, v in DETECTORS.items()},
                               **{f"classifier_{k}": v for k, v in CLASSIFIERS.items()}}.items()
        },
    }
    (OUT / "comparison.json").write_text(json.dumps(payload, indent=2) + "\n")
    fig, axis = plt.subplots(figsize=(8, 4), layout="constrained")
    axis.bar([row["configuration"] for row in results],
             [row["material_recall_on_source_boxes"] for row in results])
    axis.set(ylabel="Correct material matches / source boxes", ylim=(0, 1))
    axis.tick_params(axis="x", rotation=25)
    fig.savefig(ROOT / "reports/phase-6c-comparison.png", dpi=150)
    print("Selected", selected["configuration"])


if __name__ == "__main__":
    main()
