import argparse
import json
from pathlib import Path

import torch

from scripts.predict_waste import WastePredictor
from waste_data import DATA, decode_rgb


ROOT = DATA.parent
CLASSIFIER = ROOT / "runs/mobilenetv2-phase6b/best.pt"
DETECTOR = ROOT / "runs/yolo-phase6a/weights/best.pt"


def predict_image(predictor, image):
    """Shared validation-selected settings for the CLI and HTTP API."""
    return predictor.predict(image, confidence=0.25, image_size=416, padding=0.05, iou=0.5)


def main():
    parser = argparse.ArgumentParser(description="Run the validation-selected YOLO and MobileNetV2 pipeline.")
    parser.add_argument("images", nargs="+", type=Path)
    parser.add_argument("--device", default="cpu", choices=("cpu", "cuda:0"))
    args = parser.parse_args()
    torch.set_num_threads(2)
    predictor = WastePredictor(CLASSIFIER, DETECTOR, device=args.device)
    for path in args.images:
        with path.open("rb") as stream:
            image = decode_rgb(stream)
        detections = predict_image(predictor, image)
        print(json.dumps({"image": str(path), "detections": detections}))


if __name__ == "__main__":
    main()
