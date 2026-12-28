import csv
import json
import math
import random
import time
from pathlib import Path
from zipfile import ZipFile

import torch
import yaml
from torch import nn
from torch.utils.data import DataLoader, Dataset
from torchvision.models import mobilenet_v2

from scripts.compare_hybrid import truth
from scripts.evaluate_phase5 import iou
from scripts.predict_waste import WastePredictor
from scripts.train_mobilenet import evaluate, train_epoch, training_stage
from waste_data import CLASSES, DATA, decode_rgb


ROOT = DATA.parent
OUT = ROOT / "runs" / "mobilenetv2-detector-crops"
SOURCE = ROOT / "runs" / "mobilenetv2-phase6b" / "best.pt"
DETECTOR = ROOT / "runs" / "yolo-phase6a" / "weights" / "best.pt"


class PreparedCrops(Dataset):
    def __init__(self, rows, transform):
        self.rows = rows
        self.transform = transform

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, index):
        path, label = self.rows[index]
        with Path(path).open("rb") as stream:
            image = decode_rgb(stream)
        return self.transform(image), CLASSES.index(label)


def build_training_crops():
    crop_dir = OUT / "crops"
    crop_dir.mkdir(parents=True)
    with (DATA / "detection" / "manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream) if row["split"] == "train"]
    random.Random(42).shuffle(rows)
    archive = ZipFile(DATA / "detection_sources" / "garbage-detection.zip")
    config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
    names = [name.lower().replace("biodegradable", "organic") for name in yaml.safe_load(archive.read(config))["names"]]
    detector = WastePredictor(SOURCE, DETECTOR, device="cuda:0").detector
    counts = dict.fromkeys(CLASSES, 0)
    result = []
    for row in rows:
        if row["archive"] != "garbage-detection.zip":
            continue
        with (DATA / "detection" / row["image"]).open("rb") as stream:
            image = decode_rgb(stream)
        labels = truth(archive, row["member"], names, image.size)
        prediction, = detector.predict(image, conf=0.25, imgsz=416, device="cuda:0", verbose=False)
        used = set()
        for index, box in enumerate(prediction.boxes.xyxy.cpu().tolist()):
            choices = [(iou(box, target), target_index) for target_index, (_, target) in enumerate(labels)
                       if target_index not in used]
            if not choices:
                continue
            overlap, target_index = max(choices)
            if overlap < 0.5:
                continue
            material = labels[target_index][0]
            # Limit the common organic class so recyclable crops remain represented.
            if counts[material] >= 800:
                continue
            used.add(target_index)
            left, top, right, bottom = box
            pad_x, pad_y = (right - left) * 0.05, (bottom - top) * 0.05
            crop = image.crop((max(0, math.floor(left - pad_x)), max(0, math.floor(top - pad_y)),
                               min(image.width, math.ceil(right + pad_x)),
                               min(image.height, math.ceil(bottom + pad_y))))
            if min(crop.size) < 24:
                continue
            path = crop_dir / f"{row['pixel_sha256'][:16]}-{index:03}.jpg"
            crop.save(path, quality=92)
            result.append((path, material))
            counts[material] += 1
    archive.close()
    (OUT / "crop_counts.json").write_text(json.dumps(counts, indent=2) + "\n")
    return result


def main():
    OUT.mkdir(parents=True, exist_ok=False)
    torch.manual_seed(42)
    random.seed(42)
    torch.set_num_threads(2)
    start = time.perf_counter()
    rows = build_training_crops()
    from scripts.train_crop_classifier import Crops

    base = Crops("train")
    # Detector-produced crops receive the same training transform as existing crops.
    training = torch.utils.data.ConcatDataset([base, PreparedCrops(rows, base.transform)])
    validation = Crops("val")
    train_loader = DataLoader(training, batch_size=16, shuffle=True, num_workers=2,
                              persistent_workers=True, pin_memory=True)
    val_loader = DataLoader(validation, batch_size=32, num_workers=2,
                            persistent_workers=True, pin_memory=True)
    checkpoint = torch.load(SOURCE, map_location="cpu", weights_only=True)
    model = mobilenet_v2(weights=None)
    model.classifier[1] = nn.Linear(model.last_channel, len(CLASSES))
    model.load_state_dict(checkpoint["model"])
    model.cuda()
    training_stage(model, True)
    optimizer = torch.optim.AdamW((parameter for parameter in model.parameters() if parameter.requires_grad),
                                  lr=2e-5)
    history = []
    best = -1
    for epoch in range(1, 4):
        training_stage(model, True)
        loss, seen = train_epoch(model, train_loader, optimizer, nn.CrossEntropyLoss())
        scores = evaluate(model, val_loader)
        history.append({"epoch": epoch, "train_loss": loss, "train_images": seen,
                        "validation": scores})
        print(json.dumps(history[-1]), flush=True)
        if scores["macro_f1"] > best:
            best = scores["macro_f1"]
            torch.save({"model": model.state_dict(), "classes": CLASSES,
                        "validation": scores, "epoch": epoch}, OUT / "best.pt")
    (OUT / "history.json").write_text(json.dumps(history, indent=2) + "\n")
    (OUT / "summary.json").write_text(json.dumps({
        "wall_seconds": time.perf_counter() - start,
        "new_training_crops": len(rows),
        "best_validation_macro_f1": best,
    }, indent=2) + "\n")


if __name__ == "__main__":
    main()
