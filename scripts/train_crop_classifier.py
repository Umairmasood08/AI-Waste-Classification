import argparse
import csv
import json
import random
import time
from pathlib import Path

import torch
from PIL import Image
from torch import nn
from torch.utils.data import ConcatDataset, DataLoader, Dataset
from torchvision.models import MobileNet_V2_Weights, mobilenet_v2

from scripts.train_mobilenet import evaluate, train_epoch, training_stage
from waste_data import CLASSES, DATA, WasteDataset, decode_rgb


ROOT = DATA.parent
BASELINE = ROOT / "runs" / "mobilenetv2-phase3" / "fine-tune.pt"


class Crops(Dataset):
    def __init__(self, split):
        with (DATA / "crops" / "manifest.csv").open(newline="", encoding="utf-8") as stream:
            self.rows = [row for row in csv.DictReader(stream) if row["split"] == split]
        self.transform = WasteDataset(split).transform

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, index):
        row = self.rows[index]
        with (DATA / row["path"]).open("rb") as stream:
            image = decode_rgb(stream)
        return self.transform(image), CLASSES.index(row["label"])


def main():
    parser = argparse.ArgumentParser(description="Fine-tune a separate MobileNetV2 with source images and labeled crops.")
    parser.add_argument("--epochs", type=int, default=5)
    parser.add_argument("--patience", type=int, default=2)
    parser.add_argument("--batch", type=int, default=16)
    args = parser.parse_args()
    output = ROOT / "runs" / "mobilenetv2-phase6b"
    output.mkdir(parents=True, exist_ok=False)
    random.seed(42)
    torch.manual_seed(42)
    torch.set_num_threads(2)
    checkpoint = torch.load(BASELINE, map_location="cpu", weights_only=True)
    assert tuple(checkpoint["classes"]) == CLASSES
    model = mobilenet_v2(weights=None)
    model.classifier[1] = nn.Linear(model.last_channel, len(CLASSES))
    model.load_state_dict(checkpoint["model"])
    model.cuda()

    training = ConcatDataset([WasteDataset("train"), Crops("train")])
    validation = Crops("val")
    loaders = {
        "train": DataLoader(training, batch_size=args.batch, shuffle=True, num_workers=2,
                            persistent_workers=True, pin_memory=True),
        "val": DataLoader(validation, batch_size=args.batch, num_workers=2,
                          persistent_workers=True, pin_memory=True),
    }
    training_stage(model, True)
    optimizer = torch.optim.AdamW((p for p in model.parameters() if p.requires_grad), lr=5e-5)
    loss_fn = nn.CrossEntropyLoss()
    history = []
    best = -1
    stale = 0
    started = time.perf_counter()
    for epoch in range(1, args.epochs + 1):
        training_stage(model, True)
        loss, seen = train_epoch(model, loaders["train"], optimizer, loss_fn)
        scores = evaluate(model, loaders["val"])
        row = {"epoch": epoch, "train_loss": loss, "train_images": seen, "validation": scores}
        history.append(row)
        print(json.dumps(row), flush=True)
        if scores["macro_f1"] > best:
            best = scores["macro_f1"]
            stale = 0
            torch.save({"model": model.state_dict(), "classes": CLASSES, "validation": scores,
                        "epoch": epoch}, output / "best.pt")
        else:
            stale += 1
        (output / "history.json").write_text(json.dumps(history, indent=2) + "\n")
        if stale >= args.patience:
            break
    (output / "summary.json").write_text(
        json.dumps({"wall_seconds": time.perf_counter() - started, "epochs": len(history),
                    "best_epoch": max(history, key=lambda row: row["validation"]["macro_f1"])["epoch"],
                    "best_validation_macro_f1": best}, indent=2) + "\n",
    )


if __name__ == "__main__":
    main()
