# Phase 7B: detection dataset audit

The prepared detection data contain **1,487 train**, **315 validation**, and **315 previously used test** images. The audit read every prepared image and label, compared primary-source box counts with prepared labels, and recomputed exact and near-duplicate fingerprints. It made no changes to the training data or checkpoints.

| Check | Result |
| --- | ---: |
| Missing or empty prepared label files | 0 |
| Invalid prepared boxes (allowing 1e-6 coordinate rounding) | 0 |
| Source versus prepared box-count mismatches | 0 |
| Cross-split exact duplicate groups | 0 |
| Cross-split near-duplicate groups | 0 |
| Cross-split source-original groups | 0 |
| Very bright images (mean gray >220/255) | 461 / 2,117 (21.8%) |
| Very dark images (mean gray <35/255) | 7 / 2,117 (0.3%) |

The primary source has **5,887 organic** versus **818 paper** boxes in training, a **7.20:1** imbalance. Validation has **1,134 organic** versus **118 paper** boxes, a **9.61:1** imbalance. The [class chart](phase-7b-imbalance.png) shows all five source materials. The detector's prepared labels collapse them to one `waste` class; the source material imbalance still shapes object appearance and crop evaluation.

The [image contact sheet](phase-7b-image-audit.jpg) and [annotated review sheet](phase-7b-annotation-review.jpg) show examples with bright stock-style backgrounds, dark scenes, and both whole-item and part-level boxes. Such image style and box granularity may make multi-object deployment harder. The automatic audit cannot establish that an apparently unboxed item is missing ground truth or that a material label is wrong. The visual review was a small sample, not a full relabeling pass.

**Fresh sealed holdout:** A deterministic manifest of **100 unused export images** was reserved at ignored `data/phase7-reserved/manifest.json`, stratified as 20 images for each material. It includes 62 unused upstream test and 38 unused upstream train images. Candidate source originals and exact/near visual duplicates were screened against all prepared detection and classification images. No inference, training, or parameter selection uses this holdout in Phase 7. These images are independent of the current train/validation/test images, but they come from the **same upstream dataset**, so they are not an external-domain test. A future external collection would give a stronger deployment check.

Raw audit counts are in ignored `runs/phase7b/summary.json`.
