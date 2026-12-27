# Phase 4 YOLO11n and hybrid inference

## Detection data

| Source | License | Train | Validation | Reserved test |
| --- | --- | ---: | ---: | ---: |
| [Material Identification v2](https://universe.roboflow.com/material-identification/garbage-classification-3/dataset/2) via the [Kaggle YOLO export](https://www.kaggle.com/datasets/viswaprakash1990/garbage-detection) | CC BY 4.0 | 1,470 | 315 | 315 |
| [Post-Event Waste](https://www.dwaste.live/dataset/) by Suman Kunwar | CC BY-SA 4.0 | 17 | 0 | 0 |
| **Total images** | | **1,487** | **315** | **315** |
| **Total waste boxes** | | **10,496** | **1,961** | **1,832** |

| Original material | Train boxes | Validation boxes | Reserved test boxes |
| --- | ---: | ---: | ---: |
| Plastic | 1,209 | 228 | 328 |
| Paper | 818 | 118 | 152 |
| Glass | 1,569 | 286 | 171 |
| Metal | 1,013 | 195 | 298 |
| Organic | 5,887 | 1,134 | 883 |

The exported YOLO labels contain only `0: waste`. We omitted frames with out-of-scope annotations, grouped known export variants and perceptually similar copies, and removed 678 images from groups that overlap the Phase 2 classifier manifest. Seed 42 and a cap of 420 primary images per material stratum keep the experiment tractable on the local GPU. Training includes the Post-Event Waste collection as a single group. Validation therefore measures only the Material Identification source. Organic is the most common kind of box even with image-level stratification.

Prepared detection manifest SHA-256: `dc451eaca445b1de75f2e592a81d67ba2bdc99212858100b3142dd1b6a27aa23`.

## Local GPU benchmark

Pretrained YOLO11n ran 149 training images and 315 validation images at batch 8 and 416 pixels in FP32 on a Quadro M1200. The benchmark finished in 26.2 seconds including setup and final validation. The training pass took about 10 seconds, or approximately 14 images/s. Valid NVIDIA samples peaked at 97% GPU utilization and 1,419 MiB of device VRAM. PyTorch peaked at 1,017 MiB allocated.

## Training and validation

The full run finished its 18-epoch budget in **30 minutes 28 seconds**, including setup and final validation. Five-epoch early-stopping patience was enabled. Ultralytics selected epoch **17** by validation mAP50–95. NVIDIA samples peaked at 100% GPU utilization and 1,903 MiB of device VRAM. PyTorch peaked at 1,257 MiB allocated.

| Best checkpoint on 315 validation images | Value |
| --- | ---: |
| Precision | 0.7001 |
| Recall | 0.5360 |
| mAP50 | 0.6125 |
| mAP50–95 | 0.3647 |

The detection test split was reserved for Phase 5. The local detector checkpoint is `runs/yolo-phase4/weights/best.pt` with SHA-256 `1a16870ac82191105771d14ce0de1327a8d96edaf554f83800771c438a86aa31`.

## Hybrid inference

CPU smoke checks on six validation images confirmed that the detector returns bounded boxes and the existing MobileNetV2 returns material and confidence for each crop. Standalone classification also ran on all six images.

| Validation sample | Source annotations | Hybrid labels at detector confidence 0.25 |
| --- | --- | --- |
| `012267.jpg` | 1 plastic | 1 plastic, 1 paper |
| `008301.jpg` | 1 glass, 1 plastic | 2 plastic |
| `011069.jpg` | 1 paper | 1 paper |
| `008399.jpg` | 1 glass | 1 glass, 1 metal |
| `010242.jpg` | 1 metal | 1 metal |
| `007955.jpg` | 1 organic | 7 organic, 1 plastic, 1 glass |

The spot checks show extra detections and a missed glass label on the mixed sample. They serve as integration checks. The MobileNetV2 checkpoint hash matched the Phase 3 artifact before and after inference.
