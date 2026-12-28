# Phase 7D.3: Validation-only pipeline evaluation

Both YOLO checkpoints were evaluated on the same **315 validation images** at **512px** for one-class detection metrics. The frozen Phase 6B MobileNetV2 then classified detected crops. The current pipeline uses the Phase 6A detector at 416px, confidence 0.25, NMS IoU 0.50, and 5% crop padding. Four candidate confidence/NMS combinations were checked at 512px using validation only. The best candidate setting was confidence 0.25 and NMS IoU 0.50. Neither the prior fixed test nor the new 100-image holdout was used.

| Metric | Preserved detector / current pipeline | New candidate / best checked setting |
| --- | ---: | ---: |
| One-class detection precision at 512px | **0.7191** | 0.6709 |
| One-class detection recall at 512px | **0.5487** | 0.5343 |
| Detection mAP50 at 512px | **0.6330** | 0.6032 |
| Detection mAP50–95 at 512px | **0.3798** | 0.3508 |
| Matched source boxes at selected hybrid settings | **1,105** | 1,047 |
| Correct material matches | **950** | 909 |
| Matched-crop material accuracy | 0.8597 | **0.8682** |
| End-to-end precision | **0.6262** | 0.5639 |
| End-to-end recall | **0.4844** | 0.4635 |
| End-to-end F1 | **0.5463** | 0.5088 |
| Missed source boxes | **856** | 914 |
| Unmatched predictions | **412** | 565 |

The candidate loses **0.0289 mAP50–95** at equal resolution and **0.0375 end-to-end F1**. Its slightly higher accuracy on matched crops does not offset fewer matched objects and more unmatched predictions. [Comparison graph](phase-7d3-comparison.png) · [Candidate setting sweep](phase-7d3-sweep.png).

Of the **553** source objects that Phase 7A found with a correct-location candidate below confidence 0.25, the new detector matched **85** (15.4%) at its selected setting; **73** also received the correct material. It did not improve overall coverage because other previously matched objects were lost. The candidate settings at confidence 0.20/0.25/0.30 with NMS 0.50 yielded F1 **0.5066/0.5088/0.5032**; confidence 0.25 with NMS 0.70 yielded **0.4945**.

YOLO has one `waste` class, so it cannot produce valid plastic/paper/glass/metal/organic detection mAP. The following **source-material diagnostic** uses original verified material annotations for matched-box detection recall and complete hybrid F1. It is not a five-class YOLO score.

| Source material | Detection matched recall: current → candidate | End-to-end F1: current → candidate |
| --- | ---: | ---: |
| Plastic | .522 → .439 | .444 → .385 |
| Paper | .661 → .576 | .509 → .494 |
| Glass | .734 → .682 | .583 → .530 |
| Metal | .667 → .646 | .508 → .491 |
| Organic | .501 → .492 | .570 → .533 |

[Matched-box material confusion matrices](phase-7d3-confusion.png) · [Current predictions](phase-7d3-predictions-baseline.jpg) · [Candidate predictions](phase-7d3-predictions-candidate.jpg). Green boxes are verified annotations and red boxes are hybrid predictions. Missed and extra boxes are counted above, not included in the confusion matrices.

**Decision: do not promote the candidate.** The active `scripts.predict_improved` setting and all original best checkpoints remain unchanged. The new checkpoint is retained only as an ignored experimental artifact. The reserved holdout manifest hash was unchanged. Raw results and Ultralytics detection plots are under ignored `runs/phase7d3/`.

The remaining bottleneck is small and crowded-object detection, compounded by mixed part-level/whole-item annotation conventions and stock-style image backgrounds. Paper-only repeat sampling did not improve paper performance. A future experiment should first adjudicate disputed boxes and add verified real-world multi-object scenes. If another fine-tune is approved, explicitly control the optimizer and use a lower warm-start learning rate; Ultralytics' automatic optimizer ignored the requested learning rate in this run. Evaluate the final frozen architecture once on the sealed holdout, noting it shares the existing source distribution. No further training is part of Phase 7D.
