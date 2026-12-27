import csv
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision.models import mobilenet_v2

from scripts.train_crop_classifier import BASELINE, Crops
from scripts.train_mobilenet import evaluate
from waste_data import CLASSES, DATA


ROOT = DATA.parent
RUN = ROOT / "runs" / "mobilenetv2-phase6b"


def load(path):
    checkpoint = torch.load(path, map_location="cpu", weights_only=True)
    assert tuple(checkpoint["classes"]) == CLASSES
    model = mobilenet_v2(weights=None)
    model.classifier[1] = nn.Linear(model.last_channel, len(CLASSES))
    model.load_state_dict(checkpoint["model"])
    return model.cuda().eval()


def main():
    torch.set_num_threads(2)
    with (DATA / "crops" / "manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = list(csv.DictReader(stream))
    assert {row["source_pixel_sha256"] for row in rows if row["split"] == "train"}.isdisjoint(
        {row["source_pixel_sha256"] for row in rows if row["split"] == "val"}
    )
    loader = DataLoader(Crops("val"), batch_size=32, num_workers=2)
    original = evaluate(load(BASELINE), loader)
    improved = evaluate(load(RUN / "best.pt"), loader)
    result = {"original": original, "crop_aware": improved}
    (RUN / "comparison.json").write_text(json.dumps(result, indent=2) + "\n")
    history = json.loads((RUN / "history.json").read_text())
    fig, axis = plt.subplots(figsize=(6, 4), layout="constrained")
    axis.plot([row["epoch"] for row in history],
              [row["validation"]["macro_f1"] for row in history], marker="o")
    axis.axhline(original["macro_f1"], color="gray", linestyle="--", label="Original on crops")
    axis.set(xlabel="Epoch", ylabel="Crop validation macro-F1")
    axis.legend()
    axis.grid(alpha=0.2)
    fig.savefig(ROOT / "reports" / "phase-6b-curve.png", dpi=150)
    print(json.dumps({"original_accuracy": original["accuracy"],
                      "original_macro_f1": original["macro_f1"],
                      "crop_aware_accuracy": improved["accuracy"],
                      "crop_aware_macro_f1": improved["macro_f1"]}))


if __name__ == "__main__":
    main()
