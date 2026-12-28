# Phase 7C: validation-only hybrid inference optimization

The saved Phase 6A YOLO11n and Phase 6B MobileNetV2 checkpoints were kept fixed. Nine settings were compared on the **315 detection validation images**, containing **1,961 verified material boxes**. A correct end-to-end match requires IoU ≥0.5 and the correct material; unmatched predictions count against precision, and unmatched source boxes count against recall. Selection maximized F1 among settings with validation precision ≥0.55 and recall ≥0.45. No test or newly reserved holdout image was used.

| Setting | Precision | Recall | F1 | Missed boxes | Unmatched predictions |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline: conf .25, NMS .70, 416px, 5% padding | .5814 | .4901 | .5318 | 844 | 536 |
| Confidence .20 | .5208 | .5232 | .5220 | 769 | 778 |
| Confidence .30 | .6203 | .4707 | .5352 | 892 | 419 |
| **NMS .50, selected** | **.6262** | .4844 | **.5463** | 856 | **412** |
| NMS .85 | .4817 | .4967 | .4891 | 828 | 889 |
| Resolution 512px | .5478 | .4967 | .5210 | 819 | 636 |
| Resolution 640px | .4861 | .4727 | .4793 | 865 | 811 |
| Padding 0% | .5753 | .4850 | .5263 | 832 | 524 |
| Padding 10% | .5650 | .4763 | .5169 | 878 | 570 |

The selected setting changes only **NMS IoU from 0.70 to 0.50**. Validation F1 rises **0.0145** (0.5318 → 0.5463), precision rises **0.0449**, and recall falls **0.0056**. It removes 124 unmatched predictions but also loses 11 correct material matches and misses 12 additional source boxes. This is a modest precision-oriented improvement, not a solution to detector recall. Raising input resolution at inference without retraining did not help F1. The updated `scripts.predict_improved` uses the selected setting while retaining both models and all checkpoint files.

[Sweep chart](phase-7c-sweep.png) · [Baseline validation examples](phase-7c-baseline.jpg) · [Selected validation examples](phase-7c-selected.jpg). Green boxes are verified annotations; red boxes are hybrid predictions. The crowded examples show that NMS removes duplicates while dense overlapping organic items remain difficult. Raw sweep results are in ignored `runs/phase7c/sweep.json`.

## Recommended next training experiment, pending approval

First, manually review a focused sample of unmatched predictions and source boxes to resolve missing labels and inconsistent whole-item versus part-level boxes. Then run **one controlled YOLO11n detector experiment at 512px training resolution** with the existing leakage-safe split, early stopping, and targeted small-object, overlap, and lighting augmentation. Preserve current weights and compare validation detection recall and end-to-end F1. The 4 GB Quadro M1200 may require batch 4 at 512px. A YOLO11s experiment should be considered only after a short memory benchmark and only if the smaller model remains capacity-limited; inference at 640px alone worsened validation F1. Add independently annotated real-world waste scenes before claiming deployment performance. No training was started in Phase 7.

The 100-image sealed holdout reserved in Phase 7B remains unused for final evaluation. It is independent of current splits but shares their source distribution. Current fixed-test metrics remain historical and are not estimates for this newly selected NMS setting.
