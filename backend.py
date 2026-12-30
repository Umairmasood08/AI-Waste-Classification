"""Local EcoVision HTTP API. Run from the project root with uvicorn backend:app."""
import logging
from collections import Counter
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Lock
from time import perf_counter

from fastapi import FastAPI, HTTPException, UploadFile
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
WEIGHTS = ("runs/mobilenetv2-phase6b/best.pt", "runs/yolo-phase6a/weights/best.pt")
LIMIT = 10 * 1024**2
lock = Lock()


@asynccontextmanager
async def lifespan(app):
    app.state.model = None
    app.state.missing = [path for path in WEIGHTS if not (ROOT / path).is_file()]
    if not app.state.missing:
        try:
            import torch
            from scripts.predict_improved import CLASSIFIER, DETECTOR, WastePredictor

            torch.set_num_threads(2)
            app.state.model = WastePredictor(CLASSIFIER, DETECTOR, device="cpu")
        except Exception:
            logging.exception("Could not initialize EcoVision")
    yield


app = FastAPI(title="EcoVision", lifespan=lifespan)


@app.get("/api/health")
def health():
    return {"ready": app.state.model is not None, "missing": app.state.missing}


def read_image(file):
    if file.size is None or file.size > LIMIT:
        raise HTTPException(413, "Choose an image up to 10 MB.")
    try:
        with Image.open(file.file, formats=["JPEG", "PNG", "WEBP"]) as image:
            if file.content_type != Image.MIME[image.format]:
                raise HTTPException(415, "Image contents and media type must match.")
            if image.width * image.height > 20_000_000:
                raise HTTPException(413, "Choose an image up to 20 megapixels.")
            return ImageOps.exif_transpose(image).convert("RGB")
    except Image.DecompressionBombError:
        raise HTTPException(413, "Image too large.")
    except (OSError, ValueError, SyntaxError):
        raise HTTPException(400, "Choose a valid JPEG, PNG or WebP image.")


def classify(model, image):
    import torch
    from waste_data import CLASSES

    with torch.inference_mode():
        batch = model.transform(image).unsqueeze(0).to(model.device)
        scores = model.classifier(batch).softmax(1)[0].tolist()
    return {"probabilities": dict(zip(CLASSES, scores, strict=True))}


def detect(model, image):
    from scripts.predict_improved import predict_image

    items = []
    for obj in predict_image(model, image):
        left, top, right, bottom = obj["box_xyxy"]
        items.append({
            "category": obj["material"],
            "classificationConfidence": obj["material_confidence"],
            "detectionConfidence": obj["detection_confidence"],
            "box": {"x": left / image.width, "y": top / image.height,
                    "width": (right - left) / image.width, "height": (bottom - top) / image.height},
        })
    return {"detections": items, "count": len(items),
            "counts": Counter(item["category"] for item in items)}


def run(file, predict):
    with lock:
        image = read_image(file)
        if app.state.model is None:
            raise HTTPException(503, "Models unavailable. Check the checkpoints and restart FastAPI.")
        start = perf_counter()
        try:
            result = predict(app.state.model, image)
        except Exception:
            logging.exception("Inference failed")
            raise HTTPException(500, "Inference failed. Check the server log.")
        return {**result, "durationMs": round((perf_counter() - start) * 1000)}


@app.post("/api/classify")
def classification(file: UploadFile):
    return run(file, classify)


@app.post("/api/predict")
def prediction(file: UploadFile):
    return run(file, detect)
