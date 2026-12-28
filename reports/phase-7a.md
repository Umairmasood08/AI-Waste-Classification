# Phase 7A: validation bottlenecks

The preserved Phase 6A detector and Phase 6B classifier were inspected on the **315 detection validation images**, with **1,961 verified source boxes**. The production-style setting was confidence 0.25, 416 pixels, NMS IoU 0.70, and 5% crop padding. One-to-one matching used IoU 0.5. No test images or weights were used or changed.

| Source-box outcome | Count | Share of 844 unmatched |
| --- | ---: | ---: |
| Detection exists at IoU ≥0.5 but confidence <0.25 | **553** | **65.5%** |
| No nearby detection at IoU ≥0.1 | 164 | 19.4% |
| Nearby box with IoU 0.1–0.5 | 111 | 13.2% |
| Duplicate/assignment conflict | 16 | 1.9% |

The detector matched **1,117** source boxes. Among **536 unmatched predictions**, 387 were near a labeled object (IoU ≥0.1, including duplicates/localization errors) and 149 were not near a labeled box. The latter are possible background false positives or missing annotations; automatic matching cannot distinguish them. Median confidence was **0.732** for matched predictions, **0.381** for unmatched predictions, and **0.089** for below-threshold candidates corresponding to missed source boxes. Lowering the threshold alone may recover boxes but can sharply increase false positives.

Small boxes, defined as <1% of image area, had **136 matched and 363 unmatched**; larger boxes ≥10% had **368 matched and 86 unmatched**. For an overlap-based crowding proxy (a source box overlapping another source box at IoU ≥0.1), **433 matched and 521 unmatched**, compared with **684 matched and 323 unmatched** isolated boxes. This suggests small and crowded objects are harder. The overlap proxy does not prove visual occlusion; representative images show partial overlap and dense groups.

The prior hybrid validation had **961 correct material matches out of 1,961** boxes and 1,117 matched boxes. Thus 156 matched detections still had the wrong material. The leading loss is detection coverage, followed by classification of the retained crops.

[Unmatched-object causes](phase-7a-causes.png) · [Confidence distributions](phase-7a-confidence.png) · [Annotated missed examples](phase-7a-missed-examples.jpg). In the examples, green marks the missed source box and red shows detector outputs.

Raw counts are saved in ignored `runs/phase7a/summary.json`. The taxonomy is a geometric diagnostic, not a human adjudication of annotation quality.
