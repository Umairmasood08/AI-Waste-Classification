# AI Waste Classification

The project covers five categories: **plastic, paper, glass, metal and organic**. Phase 1 sets up the CPU environment, collects classification datasets and checks pretrained inference.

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

## Later phases

Use the prepared 70/15/15 train, validation and test split. Fine-tune MobileNetV2 in two stages: train the classifier with the backbone frozen, then unfreeze upper backbone layers and fine-tune at a lower learning rate. Classifier targets are **80% accuracy** and **0.75 macro-F1**. The application will use React with Tailwind CSS and a FastAPI backend.
