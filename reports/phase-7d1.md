# Phase 7D.1: Training data refinement

Eight bright training images and eight high-confidence disputed validation detections were reviewed against their source boxes. The [bright-image sheet](phase-7d1-bright-review.jpg) shows many white-background product images and separate part-level boxes. The [disputed-detection sheet](phase-7d1-disputed-review.jpg) includes logos, lids, produce parts, and partially overlapping objects. These examples expose inconsistent whole-item versus part-level annotation granularity. None provided enough certainty to edit a source label. **Verified annotation corrections: zero.** Validation labels were not changed.

The prepared primary training set contains **312 very bright images**. Lighting variation is handled by training augmentation in 7D.2; images remain available. No image or label was deleted.

To address the primary training box imbalance, a reproducible **training-only** list repeats each paper-containing image without an organic box once. This adds 286 image-list entries without copying files. Primary-source paper box exposure per epoch rises from **818 to 1,576**, while organic remains **5,887**; the organic:paper exposure ratio falls from **7.20:1 to 3.74:1**. The 17 Post-Event Waste training images remain in the list. [Sampling chart](phase-7d1-sampling.png).

The original training list and all validation/test images are unchanged. The reserved 100-image holdout manifest retains SHA-256 `ecedceaa80e794cbcef4ee9731eb320944fbcd000b827c17f35c3e788c677c08`. The new list and YAML live under ignored `data/detection/`; audit details are in ignored `runs/phase7d1/summary.json`.
