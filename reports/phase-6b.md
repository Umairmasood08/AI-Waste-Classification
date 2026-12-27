# Phase 6B crop-aware MobileNetV2

The original detection source annotations supplied five verified material labels. Crops were generated from training and validation source images only. The reserved detection test images and Phase 5 model artifacts were excluded. Source image hashes are disjoint between crop training and validation, and the detection preparation had removed overlaps with the Phase 2 classifier manifest.

| Material | Training crops | Validation crops |
| --- | ---: | ---: |
| Plastic | 1,036 | 189 |
| Paper | 762 | 115 |
| Glass | 1,431 | 272 |
| Metal | 884 | 145 |
| Organic | 3,801 | 954 |
| **Total** | **7,914** | **1,675** |

We excluded 2,801 crops with a side under 24 pixels and 67 with very small annotated area. Source labels outside the five materials are excluded by the detection dataset preparation. Crops, manifests, and checkpoints are stored under ignored project data and run directories.

A separate copy of the Phase 3 MobileNetV2 was fine-tuned using 3,820 original classifier training images and 7,914 annotated training crops. Five epochs took **7 minutes 2 seconds** on the Quadro M1200. Epoch 5 was selected by validation crop macro-F1.

| Model on the same 1,675 validation crops | Accuracy | Macro-F1 |
| --- | ---: | ---: |
| Original MobileNetV2 | 0.4603 | 0.4013 |
| Crop-aware MobileNetV2 | **0.8436** | **0.7421** |

![Crop validation macro-F1](phase-6b-curve.png)

Organic is 48% of training crops. Macro-F1 exposes the weaker recyclable material classes. The original standalone classifier checkpoint was preserved. These numbers measure source-annotated validation crops, not detector-produced crops or a fresh held-out evaluation set.
