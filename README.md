# AI Waste Classification

The project covers five categories: **plastic, paper, glass, metal and organic**. Phase 1 sets up the CPU environment, collects classification datasets and checks pretrained inference.

## Run EcoVision locally

Use Python 3.12 and Node.js 24 with npm. From the repository root in PowerShell, install the CPU dependencies and start FastAPI.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend:app --host 127.0.0.1 --port 8000
```

For inference, obtain the selected checkpoints from Umair and verify both hashes against the supplied SHA256SUMS.txt before installation. Use only trusted files. Keep them outside Git in the following locations and restart FastAPI after placing them.

- `runs/yolo-phase6a/weights/best.pt` contains the YOLO11n detector.
- `runs/mobilenetv2-phase6b/best.pt` contains the MobileNetV2 crop classifier.

No training or dataset setup is necessary. Check [model readiness](http://127.0.0.1:8000/api/health) before predicting. If `ready` is false, inspect `missing` and the startup log. Valid uploads return HTTP 503 until both models initialize.

In a second PowerShell window, start the frontend.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open the URL Vite prints. Select Classification for one item or Detection for a scene. Vite forwards `/api` to localhost port 8000. Stop each server with Ctrl+C.

### API and checks

See [interactive API docs](http://127.0.0.1:8000/docs). Both POST routes take a multipart `file` field containing a JPEG, PNG or WebP up to 10 MiB and 20 megapixels. Images are oriented using EXIF. The app does not save uploads.

- `POST /api/classify` returns five whole-image probabilities from the selected crop classifier. Standalone Phase 3 accuracy figures do not apply to this endpoint.
- `POST /api/predict` calls the hybrid predictor with the selected 416px size, 0.25 confidence, 0.50 IoU and 5% padding. It returns normalized crop boxes (top-left x/y, width, height), categories, separate detector and material scores, total count and counts by material. Both endpoints report inference time in milliseconds.

From the root, compare the HTTP result and original CLI on the same image once the checkpoints are available.

```powershell
curl.exe -F "file=@frontend/src/assets/materials.jpg" http://127.0.0.1:8000/api/predict
.\.venv\Scripts\python.exe -m scripts.predict_improved frontend/src/assets/materials.jpg
```

With FastAPI running, run the following from `frontend`. Playwright starts the production preview on port 4173. For bundled Chromium, omit the Edge setting and run `npx playwright install chromium` once.

```powershell
npm.cmd run lint
npm.cmd run validate:research
npm.cmd run build
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npx.cmd playwright test
```

The browser suite submits a bottle crop and a full scene. Tests require model readiness by default. Set `ALLOW_MISSING_MODELS=1` only for a separate unavailable-state check without checkpoints. With models ready it checks real responses and rendering. Model accuracy requires separate evaluation.

## Setup on Windows

From the repository root with Python 3.12 installed:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Save the [UCI RealWaste archive](https://archive.ics.uci.edu/static/public/908/realwaste.zip) as `data/raw/realwaste.zip` and the [authors' resized TrashNet archive](https://huggingface.co/datasets/garythung/trashnet/resolve/main/dataset-resized.zip) as `data/raw/trashnet-resized.zip`. The checks can read the ZIPs without extracting them. The archives use about 698 MiB combined, plus space for the environment and checkpoints.

```powershell
.\.venv\Scripts\python.exe scripts/count_datasets.py
.\.venv\Scripts\python.exe scripts/check_inference.py path\to\image.jpg
```

The inference check uses COCO-pretrained YOLO11n and ImageNet-pretrained MobileNetV2. It downloads missing checkpoints into `weights/` and runs both models on CPU. The Phase 1 sample is the [Ultralytics bus photo](https://ultralytics.com/images/bus.jpg).

## Classification datasets

- **RealWaste** by Sam Single, Saeid Iranmanesh and Raad Raad. CC BY 4.0. [UCI dataset and attribution](https://doi.org/10.24432/C5SS4G).
- **TrashNet** by Gary Thung and Mindy Yang. MIT per the [authors' dataset card](https://huggingface.co/datasets/garythung/trashnet) and [repository license](https://github.com/garythung/trashnet/blob/master/LICENSE).

| Source label | RealWaste | TrashNet |
| --- | ---: | ---: |
| Plastic | 921 | 482 |
| Paper | 500 | 594 |
| Glass | 420 | 501 |
| Metal | 790 | 410 |
| Food Organics | 411 | — |
| Vegetation | 436 | — |
| Cardboard | 461 | 403 |
| Miscellaneous Trash / Trash | 495 | 137 |
| Textile Trash | 318 | — |
| **Total** | **4,752** | **2,527** |

Both archives provide image-level labels. Phase 2 maps RealWaste Food Organics and Vegetation to organic. Paper keeps its source label. Cardboard, textile and general trash are excluded.

## Prepare the classifier dataset

```powershell
.\.venv\Scripts\python.exe -m scripts.prepare_dataset
```

The script writes `data/manifest.csv` with the original ZIP and member paths, label, split and decoded-pixel hash. It screens out unreadable images, images smaller than 64 pixels on either side, and near-solid frames. It groups exact RGB matches and near-identical resizes or re-encodes using a difference hash and RGB thumbnail comparison. Each same-label group contributes one image. Groups with conflicting labels are excluded. The split uses seed 42 and allocates 70/15/15 within each class, with largest-remainder rounding.

`WasteDataset("train")`, `WasteDataset("val")` and `WasteDataset("test")` in `waste_data.py` read the original ZIPs directly. All splits return normalized RGB tensors of shape `(3, 224, 224)`. Training uses random resized crops and horizontal flips. Validation and test use the pretrained MobileNetV2 resize and center crop.

| Class | Train | Validation | Test | Total |
| --- | ---: | ---: | ---: | ---: |
| Plastic | 981 | 210 | 210 | 1,401 |
| Paper | 766 | 164 | 164 | 1,094 |
| Glass | 642 | 138 | 138 | 918 |
| Metal | 839 | 180 | 180 | 1,199 |
| Organic | 592 | 127 | 127 | 846 |
| **Total** | **3,820** | **819** | **819** | **5,458** |

RealWaste contributed 3,477 images, including all organic images. TrashNet contributed 1,981. Plastic is the largest class and organic the smallest, at a ratio of 1.66 to 1. The automated checks excluded 1,814 out-of-scope images, one same-label near-duplicate and six images in duplicate groups with conflicting labels. No corrupt, undersized or near-solid images were found among the in-scope candidates. The similarity check covers exact copies and close visual matches. Visual review was limited to a 40-image spot check.

## YOLO annotation candidates

- **TACO** provides COCO boxes and masks for in-context litter. Map clear material labels such as plastic bottles, normal paper, glass bottles and metal cans to the four recyclable categories. Check per-image rights and attribution from the original annotation metadata before reuse. [TACO project and annotations](https://github.com/pedropro/TACO).
- **AI for Waste Sorting** on Roboflow Universe lists CC BY 4.0 and two object detection dataset versions. Its labels include banana peel, orange peel and organic, as well as examples of each recyclable category. Review the generic organic label for consistency with the peel labels before merging them. [AI for Waste Sorting](https://universe.roboflow.com/clownfish-hmpwq/ai-for-waste-sorting-molu9).
- **Organic Wastes** lists object boxes for apple cores, banana peels, eggshells and other food scraps under CC BY 4.0. The public listing has no export version, so treat it as a lead. [Organic Wastes](https://universe.roboflow.com/tupt-ytg9d/organic-wastes-eojh3).

## Train MobileNetV2 on the local Quadro M1200

On the verified Windows system (driver 581.15), install the CUDA 12.6 wheels after the base setup. Point temporary files at the project drive to accommodate the approximately 2.6 GB PyTorch wheel.

```powershell
New-Item -ItemType Directory -Force .python/cuda-tmp | Out-Null
$env:TEMP = "$PWD/.python/cuda-tmp"
$env:TMP = $env:TEMP
$env:PIP_CACHE_DIR = "$PWD/.python/pip-cache"
.\.venv\Scripts\python.exe -m pip install --no-deps --index-url https://download.pytorch.org/whl/cu126 torch==2.9.1+cu126 torchvision==0.24.1+cu126
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m scripts.train_mobilenet --benchmark --batch-size 16 --output runs/mobilenetv2-benchmark-b16
.\.venv\Scripts\python.exe -m scripts.train_mobilenet --batch-size 16 --head-epochs 4 --fine-epochs 6 --output runs/mobilenetv2-phase3
```

Run installation in a dedicated PowerShell session so the temporary-file settings are scoped to that session. The CUDA wheels use the existing NVIDIA driver. Each training invocation takes a fresh output directory.

The classifier trains on the prepared split with the backbone frozen for four epochs. It then unfreezes the last five feature blocks for six epochs at a lower learning rate. The best checkpoint in each stage is selected by validation macro-F1, with accuracy as the tiebreaker. The best fine-tuned checkpoint is evaluated once on the held-out test set against **80% accuracy** and **0.75 macro-F1**.

The batch-16 FP32 benchmark measured 253 images/s for head training and 163 images/s for fine-tuning. The GPU reached 99% utilization and 397 MiB device memory. The local training run took about 4 minutes 25 seconds across its ten epochs. Its selected checkpoint scored **93.53% accuracy** and **0.9386 macro-F1** on 819 held-out images. The checkpoint and raw metrics are in the ignored `runs/mobilenetv2-phase3/` directory. [Phase 3 metrics and training curves](reports/phase-3.md).

## Detection and hybrid inference

Save the [Material Identification v2 YOLO export](https://www.kaggle.com/datasets/viswaprakash1990/garbage-detection) as `data/detection_sources/garbage-detection.zip` and [Suman Kunwar's Post-Event Waste](https://www.kaggle.com/datasets/sumn2u/posteventwaste) as `data/detection_sources/posteventwaste.zip`. The first is attributed to [Material Identification on Roboflow Universe](https://universe.roboflow.com/material-identification/garbage-classification-3/dataset/2) under CC BY 4.0. The second is attributed to [D.Waste](https://www.dwaste.live/dataset/) under CC BY-SA 4.0. The prepared data adds one-class labels and new split assignments.

```powershell
.\.venv\Scripts\python.exe -m scripts.prepare_detection
.\.venv\Scripts\python.exe -m scripts.train_detector --benchmark --batch 8 --imgsz 416
.\.venv\Scripts\python.exe -m scripts.train_detector --batch 8 --imgsz 416
.\.venv\Scripts\python.exe -m scripts.predict_waste --mode hybrid path\to\image.jpg
.\.venv\Scripts\python.exe -m scripts.predict_waste --mode classify path\to\image.jpg
```

Preparation maps biological and biodegradable labels to organic for source accounting. It drops images with out-of-scope annotations to avoid teaching the detector to ignore unboxed items. Retained boxes all use YOLO class `0: waste`. The split groups known source originals and visually near-identical images, removes overlaps detected against the classifier manifest, and keeps the single Post-Event Waste collection in training. Selected upstream test images remain in the holdout. `train.yaml` references only train and validation. Use `phase5.yaml` for the reserved detection test in Phase 5.

Hybrid mode returns pixel-space boxes, detector confidence, and one of the five materials with its separate classifier confidence for each valid crop. Standalone mode classifies the whole image using the same saved MobileNetV2 model. Both default to CPU and accept `--device cuda:0`.

[Phase 4 data, validation metrics, and hybrid checks](reports/phase-4.md).

## Final evaluation

The [Phase 5 report](reports/phase-5.md) records the reserved detector test metrics, matched hybrid material results, CPU and GPU timing, confidence behavior, representative predictions, and limits. Run `python -m scripts.evaluate_phase5` with the project environment to regenerate the hybrid metrics and figures from the saved checkpoints. Run `python -m scripts.check_confidence` for the validation-only confidence check.

## Phase 6 model improvement

The [Phase 6A report](reports/phase-6a.md) compares the original and extended YOLO11n validation runs. The extended run uses `python -m scripts.train_detector --name yolo-phase6a --batch 8 --imgsz 416 --epochs 50 --patience 10`.

The [Phase 6B report](reports/phase-6b.md) documents source-labeled crop preparation, training, and validation. Run `python -m scripts.prepare_crops`, `python -m scripts.train_crop_classifier`, and `python -m scripts.evaluate_crop_classifier` to reproduce it from the saved source archives.

The [Phase 6C report](reports/phase-6c.md) compares complete hybrid pipelines on validation images and records the selected configuration. Run `python -m scripts.compare_hybrid` to regenerate the comparison. Run `python -m scripts.predict_improved path\to\image.jpg` for the selected pipeline. The original standalone classifier remains available through `scripts.predict_waste --mode classify`.

The application uses React with Tailwind CSS and a FastAPI backend.

## Phase 7 validation diagnostics

[Phase 7A](reports/phase-7a.md) quantifies missed objects, localization errors, false positives, object size, and overlap on the detection validation split. [Phase 7B](reports/phase-7b.md) audits dataset integrity and reserves 100 unused images outside the existing splits in ignored `data/phase7-reserved/manifest.json`. [Phase 7C](reports/phase-7c.md) compares a bounded inference-setting sweep on validation only. The validation-selected hybrid command `python -m scripts.predict_improved path\to\image.jpg` now uses NMS IoU 0.50; YOLO and MobileNetV2 checkpoints are unchanged. No Phase 7 test results or training runs were produced.

## Phase 7D targeted detector experiment

[Dataset refinement](reports/phase-7d1.md) reviews disputed annotations and creates a training-only paper sampling list. [Training](reports/phase-7d2.md) records the single 512px YOLO11n fine-tune and GPU memory. [Pipeline evaluation](reports/phase-7d3.md) compares both detectors and complete hybrid inference on validation. The new checkpoint did not improve detection mAP or end-to-end F1, so `scripts.predict_improved` continues to use the preserved Phase 6A YOLO and Phase 6B MobileNetV2. The reserved holdout remains unused.

## One-cycle hybrid optimization

The [one-cycle evaluation report](reports/cycle-evaluation.md) records the single additional crop-aware training attempt, validation-only confidence and padding selection, and fixed-test before/after comparison. The new classifier candidate did not beat the existing Phase 6B checkpoint on validation, so the selected pipeline continues to use the Phase 6A detector and Phase 6B classifier. Reproduce the checks with `python -m scripts.compare_cycle`, `python -m scripts.tune_cycle`, `python -m scripts.evaluate_cycle`, and `python -m scripts.evaluate_cycle_detector`. The training command `python -m scripts.train_detector_crops` creates a fresh ignored output directory and is not part of routine evaluation.
