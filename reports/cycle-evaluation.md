# One-cycle hybrid optimization and fixed-test evaluation

**Decision:** Keep the existing Phase 6A YOLO11n and Phase 6B MobileNetV2 checkpoints. The one additional training cycle produced a weaker classifier candidate on validation. The selected end-to-end configuration is detector confidence **0.25**, crop padding **5%**, and NMS IoU **0.70**. These are the same settings selected in Phase 6C; this cycle did not establish a further model gain.

## Bottleneck and single training cycle

The original whole-image classifier reached **93.53%** accuracy on its separate 819-image classification test, but only **43.54%** material accuracy on matched detection crops in the 315-image detection test. Tight boxes, clutter, small objects, and the 256-resize/224-center-crop inference transform change what MobileNetV2 sees. Detection also missed 842 of 1,832 verified test boxes at the original threshold. The crop distribution shift was the largest correctable gap, so only MobileNetV2 was fine-tuned.

Starting from the Phase 6B checkpoint, one three-epoch GPU cycle combined 7,914 existing annotation crops with **3,486** detector-produced crops from detection **training** images. The added crop counts were plastic 691, paper 470, glass 800, metal 725, organic 800. Source annotations supplied labels to detector boxes with IoU at least 0.5. Validation images and related crops were excluded from training. The cycle took **308 seconds** including crop preparation.

| Classifier | Separate validation crop macro-F1 | Complete validation: correct material boxes / 1,961 |
| --- | ---: | ---: |
| Existing Phase 6B | **0.7421** | **961** |
| One-cycle candidate | 0.7113 | 940 |

The candidate was saved separately in ignored `runs/mobilenetv2-detector-crops/best.pt` for audit. The original checkpoint remains selected. [Training curve](cycle-training-curve.png).

Five confidence/padding pairs were compared on the 315 validation detection images. End-to-end F1 selected **0.25 / 0.05** at **0.5318**. Confidence 0.15 raised recall but lowered F1 to 0.4986 through 1,164 unmatched predictions. At 0.35 / 0.05, F1 was 0.5274. Padding 0 and 0.10 at confidence 0.25 gave F1 0.5263 and 0.5169. [Validation sweep](cycle-validation-sweep.png).

## Fixed detection test: before versus selected pipeline

The same 315 Phase 5 test images and 1,832 verified material boxes were used. Before is Phase 4 YOLO11n plus Phase 3 MobileNetV2 at confidence 0.25 and zero padding. After is the selected Phase 6A detector plus preserved Phase 6B classifier at confidence 0.25 and 5% padding. Detection mAP uses one-class YOLO evaluation. End-to-end scores require the **correct material and a one-to-one box match at IoU 0.5**. Every unmatched prediction counts against precision; every unmatched ground-truth box counts against recall. Classification accuracy is conditional on matched boxes, not an all-object accuracy.

| Metric | Before | After |
| --- | ---: | ---: |
| Matched-crop classification accuracy | 43.54% | **85.20%** |
| Detection mAP50 | 0.5812 | **0.6070** |
| Detection mAP50–95 | 0.3543 | **0.3824** |
| End-to-end precision | 0.2549 | **0.5230** |
| End-to-end recall | 0.2353 | **0.4651** |
| End-to-end F1 | 0.2447 | **0.4923** |
| Correct material matches | 431 | **852** |
| Missed boxes | 842 | 832 |
| Unmatched predictions | 701 | 629 |

The after detector's one-class precision and recall at Ultralytics' evaluation operating point were **0.7048** and **0.5147**. The baseline values were **0.6889** and **0.4929**. [Before/after chart](cycle-before-after.png).

| Material | Before precision / recall / F1 | After precision / recall / F1 |
| --- | --- | --- |
| Plastic | .216 / .226 / .221 | **.463 / .366 / .409** |
| Paper | .071 / .237 / .109 | **.507 / .461 / .483** |
| Glass | .306 / .257 / .279 | **.414 / .561 / .476** |
| Metal | .285 / .332 / .307 | **.601 / .490 / .540** |
| Organic | .509 / .202 / .289 | **.555 / .476 / .512** |

Matched-box confusion matrices for both pipelines are in the [confusion chart](cycle-confusion.png). The selected pipeline's matrix is below; rows are verified material and columns are predicted material. It excludes missed and extra boxes, which are counted separately above.

| Actual \ Predicted | Plastic | Paper | Glass | Metal | Organic |
| --- | ---: | ---: | ---: | ---: | ---: |
| Plastic | 120 | 7 | 12 | 5 | 22 |
| Paper | 15 | 70 | 4 | 8 | 3 |
| Glass | 1 | 3 | 96 | 4 | 4 |
| Metal | 8 | 3 | 11 | 146 | 4 |
| Organic | 8 | 12 | 10 | 4 | 420 |

[Before predictions](cycle-predictions-before.jpg) · [After predictions](cycle-predictions-after.jpg). Green boxes show verified annotations and red boxes show pipeline outputs. The crowded plastic examples expose duplicate and overlapping detections, and a bottle cap can be classified as metal within a larger plastic item.

## Integrity and limits

Only one additional training cycle ran, and it did not improve validation metrics. The large before/after gain reflects previously trained Phase 6A/6B checkpoints and validation-selected pipeline settings; it must not be attributed to this new training cycle. Both original and selected checkpoint hashes match the prior Phase 6 reports. The test set was already evaluated in Phase 5, so this is a fixed-set comparison rather than independent new external validation. The standalone 93.53% result comes from a different image source and task. Detection remains the main end-to-end limit: after optimization, 832 source boxes are still missed and 629 predictions are unmatched. Some matching changes with padding because the current pipeline reports the padded crop box as its output box.

Raw metrics, training history, validation sweep, and candidate weights are under ignored `runs/`. The source datasets and all weights remain outside Git.
