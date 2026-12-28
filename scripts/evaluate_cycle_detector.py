"""Evaluate the selected Phase 6A detector once on the reserved Phase 5 test split."""

import json

import torch
from ultralytics import YOLO

from waste_data import DATA


def main():
    torch.set_num_threads(2)
    root = DATA.parent
    model = YOLO(str(root / "runs/yolo-phase6a/weights/best.pt"))
    metrics = model.val(data=str(DATA / "detection/phase5.yaml"), split="test",
                        imgsz=416, batch=8, device="cuda:0", plots=True,
                        project=str(root / "runs"), name="cycle-yolo-test", exist_ok=False)
    result = {"precision": float(metrics.box.mp), "recall": float(metrics.box.mr),
              "map50": float(metrics.box.map50), "map50_95": float(metrics.box.map)}
    (root / "runs/cycle-yolo-test.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result))


if __name__ == "__main__":
    main()
