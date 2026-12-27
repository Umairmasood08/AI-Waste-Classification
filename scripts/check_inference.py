import argparse
import os
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description="Run both pretrained models on CPU.")
    parser.add_argument("image", type=Path)
    args = parser.parse_args()
    if not args.image.is_file():
        parser.error(f"Image does not exist: {args.image}")

    weights_dir = Path(__file__).resolve().parents[1] / "weights"
    config_dir = weights_dir / "ultralytics"
    config_dir.mkdir(parents=True, exist_ok=True)
    os.environ["YOLO_CONFIG_DIR"] = str(config_dir)

    import torch
    import torchvision
    import ultralytics
    from PIL import Image
    from torchvision.models import MobileNet_V2_Weights, mobilenet_v2
    from ultralytics import YOLO

    torch.set_num_threads(2)
    torch.hub.set_dir(str(weights_dir / "torch"))
    print(f"PyTorch {torch.__version__}, torchvision {torchvision.__version__}, "
          f"Ultralytics {ultralytics.__version__}", flush=True)

    detector = YOLO(str(weights_dir / "yolo11n.pt"))
    result, = detector.predict(str(args.image), device="cpu", save=False, verbose=False)
    boxes = result.boxes.data
    if boxes.device.type != "cpu" or not torch.isfinite(boxes).all():
        raise RuntimeError("YOLO11n did not return valid CPU detections")
    print(f"YOLO11n CPU: {len(boxes)} COCO detections", flush=True)

    weights = MobileNet_V2_Weights.DEFAULT
    classifier = mobilenet_v2(weights=weights).cpu().eval()
    with Image.open(args.image) as image:
        batch = weights.transforms()(image.convert("RGB")).unsqueeze(0)
    with torch.inference_mode():
        logits = classifier(batch)
    if logits.device.type != "cpu" or logits.shape != (1, 1000) or not torch.isfinite(logits).all():
        raise RuntimeError("MobileNetV2 did not return valid CPU logits")
    label = weights.meta["categories"][logits.argmax(dim=1).item()]
    print(f"MobileNetV2 CPU: shape {tuple(logits.shape)}, ImageNet top-1 {label}")


if __name__ == "__main__":
    main()
