import argparse
import json
import math
import os
from pathlib import Path

import torch
from torch import nn
from torchvision.models import MobileNet_V2_Weights, mobilenet_v2

from waste_data import CLASSES, DATA, decode_rgb


ROOT = DATA.parent
CLASSIFIER = ROOT / "runs" / "mobilenetv2-phase3" / "fine-tune.pt"
DETECTOR = ROOT / "runs" / "yolo-phase4" / "weights" / "best.pt"


class WastePredictor:
    def __init__(self, classifier=CLASSIFIER, detector=None, device="cpu"):
        self.device = torch.device(device)
        checkpoint = torch.load(classifier, map_location="cpu", weights_only=True)
        if tuple(checkpoint["classes"]) != CLASSES:
            raise ValueError("Classifier checkpoint class order does not match the project")
        self.classifier = mobilenet_v2(weights=None)
        self.classifier.classifier[1] = nn.Linear(self.classifier.last_channel, len(CLASSES))
        self.classifier.load_state_dict(checkpoint["model"])
        self.classifier.to(self.device).eval()
        self.transform = MobileNet_V2_Weights.DEFAULT.transforms()
        self.detector = None
        if detector is not None:
            config = ROOT / "weights" / "ultralytics"
            config.mkdir(parents=True, exist_ok=True)
            os.environ.setdefault("YOLO_CONFIG_DIR", str(config))
            from ultralytics import YOLO

            self.detector = YOLO(str(detector))
            if self.detector.names != {0: "waste"}:
                raise ValueError("Detector checkpoint must have one class named waste")

    @torch.inference_mode()
    def classify(self, images):
        predictions = []
        for start in range(0, len(images), 32):
            batch = torch.stack([self.transform(image.convert("RGB")) for image in images[start:start + 32]])
            scores, indices = self.classifier(batch.to(self.device)).softmax(1).max(1)
            predictions.extend(
                {"material": CLASSES[index], "material_confidence": score}
                for score, index in zip(scores.tolist(), indices.tolist(), strict=True)
            )
        return predictions

    def predict(self, image, confidence=0.25, image_size=416, padding=0.0, iou=0.7):
        if self.detector is None:
            return self.classify([image])[0]
        rgb = image.convert("RGB")
        result, = self.detector.predict(
            rgb, conf=confidence, imgsz=image_size, iou=iou, device=str(self.device), verbose=False,
        )
        crops, detections = [], []
        for left, top, right, bottom, score, _ in result.boxes.data.cpu().tolist():
            pad_x = (right - left) * padding
            pad_y = (bottom - top) * padding
            box = (
                max(0, math.floor(left - pad_x)), max(0, math.floor(top - pad_y)),
                min(rgb.width, math.ceil(right + pad_x)), min(rgb.height, math.ceil(bottom + pad_y)),
            )
            if box[0] < box[2] and box[1] < box[3]:
                crops.append(rgb.crop(box))
                detections.append({"box_xyxy": box, "detection_confidence": score})
        return [
            {**detection, **material}
            for detection, material in zip(detections, self.classify(crops), strict=True)
        ]


def main():
    parser = argparse.ArgumentParser(description="Classify waste images or classify detected waste crops.")
    parser.add_argument("images", nargs="+", type=Path)
    parser.add_argument("--mode", choices=("classify", "hybrid"), default="classify")
    parser.add_argument("--classifier", type=Path, default=CLASSIFIER)
    parser.add_argument("--detector", type=Path, default=DETECTOR)
    parser.add_argument("--device", choices=("cpu", "cuda:0"), default="cpu")
    parser.add_argument("--confidence", type=float, default=0.25)
    parser.add_argument("--imgsz", type=int, default=416)
    args = parser.parse_args()
    if not 0 < args.confidence <= 1:
        parser.error("--confidence must be greater than zero and at most one")
    torch.set_num_threads(2)
    predictor = WastePredictor(
        classifier=args.classifier,
        detector=args.detector if args.mode == "hybrid" else None,
        device=args.device,
    )
    for path in args.images:
        with path.open("rb") as stream:
            image = decode_rgb(stream)
        prediction = predictor.predict(image, args.confidence, args.imgsz)
        print(json.dumps({"image": str(path), "mode": args.mode, "prediction": prediction}))


if __name__ == "__main__":
    main()
