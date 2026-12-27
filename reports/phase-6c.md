# Phase 6C hybrid validation comparison

The original and improved pipelines were compared on the same 315 detection validation images with 1,961 verified source boxes. A prediction was matched one-to-one at IoU 0.5. We selected the configuration with the most correct material matches per source box, using false positives as a tiebreaker. All settings were selected on validation data.

| Configuration | Correct material matches | Missed boxes | Unmatched predictions | Correct / 1,961 source boxes |
| --- | ---: | ---: | ---: | ---: |
| Original detector and classifier | 491 | 806 | 738 | 25.04% |
| Extended detector and crop-aware classifier | 951 | 832 | 524 | 48.50% |
| **Selected, 5% crop padding** | **961** | **844** | **536** | **49.01%** |
| 10% crop padding | 934 | 878 | 570 | 47.63% |
| 5% padding, confidence 0.40 | 821 | 1,009 | 240 | 41.87% |
| 5% padding, NMS IoU 0.50 | 950 | 856 | 412 | 48.44% |

![Validation hybrid comparison](phase-6c-comparison.png)

![Representative baseline and improved predictions](phase-6c-predictions.jpg)

The selected pipeline uses the extended YOLO11n checkpoint, crop-aware MobileNetV2, confidence 0.25, 5% box padding, and NMS IoU 0.70. Tighter NMS and higher confidence reduced unmatched predictions but also reduced correct material matches. More padding improved matched crop classification slightly but can change the matching IoU and increase unmatched predictions. The crop-aware model drove most of the gain. Plastic and paper confusion and missed small or cluttered objects remain visible in validation examples.

The original Phase 5 test results remain historical baselines. No independent untouched evaluation set with verified material boxes was available for improved-model selection or final performance measurement. The reserved detection test set was already used in Phase 5, so an improved test score on it would carry a reused-test limitation. The numbers above are validation results.
