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

Proposed mapping for the later split: combine RealWaste Food Organics and Vegetation as organic. Keep paper as its source class and exclude cardboard, textile and general trash until a mapping is agreed. TrashNet has no organic class. Both archives provide image-level labels.

## YOLO annotation candidates

- **TACO** provides COCO boxes and masks for in-context litter. Map clear material labels such as plastic bottles, normal paper, glass bottles and metal cans to the four recyclable categories. Check per-image rights and attribution from the original annotation metadata before reuse. [TACO project and annotations](https://github.com/pedropro/TACO).
- **AI for Waste Sorting** on Roboflow Universe lists CC BY 4.0 and two object detection dataset versions. Its labels include banana peel, orange peel and organic, as well as examples of each recyclable category. Review the generic organic label for consistency with the peel labels before merging them. [AI for Waste Sorting](https://universe.roboflow.com/clownfish-hmpwq/ai-for-waste-sorting-molu9).
- **Organic Wastes** lists object boxes for apple cores, banana peels, eggshells and other food scraps under CC BY 4.0. The public listing has no export version, so treat it as a lead. [Organic Wastes](https://universe.roboflow.com/tupt-ytg9d/organic-wastes-eojh3).

## Later phases

Use the proposal's 70/15/15 train, validation and test split. Fine-tune MobileNetV2 in two stages: train the classifier with the backbone frozen, then unfreeze upper backbone layers and fine-tune at a lower learning rate. Classifier targets are **80% accuracy** and **0.75 macro-F1**. The application will use React with Tailwind CSS and a FastAPI backend.
