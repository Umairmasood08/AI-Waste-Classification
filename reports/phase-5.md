# Phase 5 final evaluation

The saved Phase 3 MobileNetV2 and Phase 4 YOLO11n checkpoints were evaluated without training or weight changes. The detector used the 315 reserved test images once at 416 pixels. The two test sets serve different tasks and come from different sources.

## MobileNetV2 classification

| Selected stage | Validation accuracy | Validation macro-F1 |
| --- | ---: | ---: |
| Frozen backbone | 88.64% | 0.8923 |
| Fine-tuned | 94.63% | 0.9500 |

The saved fine-tuned result on 819 classifier test images was **93.53% accuracy** and **0.9386 macro-F1**. It exceeds the proposal targets of 80% accuracy and 0.75 macro-F1. See the [Phase 3 report](phase-3.md) for per-class scores, confusion matrix, and training curves.

## YOLO11n detection

| Split | Images | Boxes | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Validation | 315 | 1,961 | 0.7001 | 0.5360 | 0.6125 | 0.3647 |
| Reserved test | 315 | 1,832 | 0.6889 | 0.4929 | 0.5812 | 0.3543 |

![Detection precision-recall curve](phase-5-pr-curve.png)

![Detection confusion matrix](phase-5-detection-confusion.png)

The detector is more limited by recall than precision on this dataset. Organic objects dominate the box counts. The one-class detector cannot measure material-specific detection recall directly.

## Hybrid material classification

The original six-class annotations in the Material Identification export supply material labels for the five retained materials. At detector confidence 0.25, we paired predictions to source boxes one-to-one at IoU 0.5. This matched **990 of 1,832** source boxes. Material accuracy among matched crops was **43.54%**. The detector produced 1,691 boxes, including unmatched predictions.

| True material | Plastic | Paper | Glass | Metal | Organic |
| --- | ---: | ---: | ---: | ---: | ---: |
| Plastic | 74 | 68 | 12 | 8 | 11 |
| Paper | 41 | 36 | 1 | 12 | 2 |
| Glass | 10 | 4 | 44 | 26 | 5 |
| Metal | 43 | 10 | 9 | 99 | 3 |
| Organic | 61 | 129 | 30 | 74 | 178 |

Rows show verified source material and columns show the hybrid prediction. The confusion matrix includes matched detections only. Missed objects and extra detections appear in the detector results and match counts above. MobileNetV2's strong standalone score does not transfer directly to these small, cluttered, and sometimes overlapping crops.

![Matched material confusion matrix](phase-5-material-confusion.png)

![Representative held-out predictions](phase-5-predictions.jpg)

Green boxes are source annotations and red boxes are hybrid predictions. The held-out images contain multiple items and clutter. A brightness probe on one held-out image returned 3 detections when brightened and 4 when dimmed. It is an example of lighting sensitivity, without separate ground truth for the altered images.

## Local inference timing

The same 20 seeded test images were timed after two warmup images, sequentially, with PyTorch limited to two CPU threads. GPU times include host-to-device work and synchronization. Figures are mean milliseconds per image on this machine.

| Mode | CPU | Quadro M1200 GPU |
| --- | ---: | ---: |
| Standalone classifier | 29.2 ms | 13.4 ms |
| Detector and classifier | 174.6 ms | 64.4 ms |

On 20 validation images, raising the detector confidence from 0.25 to 0.50 reduced predictions from 50 to 40. One image had no detections at 0.50. Hybrid mode returns an empty list in that case. These thresholds were checked on validation data without using the held-out results to choose a new threshold.

## Limits

The detector's labels contain one class, waste. The hybrid material check uses the original source labels for matched boxes and leaves unmatched objects out of its material accuracy. It does not establish end-to-end five-class precision or recall. The test detection source is Material Identification only. The Post-Event Waste collection was used in training, so this test does not measure transfer to that event. Timing is a small local sample and includes image preprocessing.

The saved MobileNetV2 and YOLO11n checkpoint hashes were checked before and after evaluation. Model files, source datasets, and generated evaluation data remain outside Git.
