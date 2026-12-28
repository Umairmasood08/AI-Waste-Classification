# Phase 7D.2: One targeted YOLO11n fine-tune

One YOLO11n experiment started from the preserved Phase 6A best checkpoint. It used the Phase 7D.1 training-only paper sampling list, the unchanged 315-image validation split, 512px input, batch 8, a 20-epoch cap, and early stopping patience 5. Built-in mosaic (0.8), value/brightness jitter (0.45), scale (0.4), and translation (0.1) addressed crowded scenes, lighting, and object scale. MobileNetV2 was not trained.

A forward/backward memory probe without an optimizer step peaked at **1,218 MiB reserved** for batch 8. The actual training run peaked at **2,114 MiB device memory** in `nvidia-smi` and **1,700 MiB PyTorch allocated**. Mean sampled GPU utilization was **82.6%**. The batch fit the 4 GB Quadro M1200.

Early stopping ended the run after **6 epochs**, with the best checkpoint from **epoch 1**. Total wall time was **1,019 seconds (17.0 minutes)**. The selected candidate's final validation pass gave one-class precision **0.6709**, recall **0.5343**, mAP50 **0.6032**, and mAP50–95 **0.3508** at 512px. The earlier Phase 6A checkpoint had mAP50–95 **0.3989** at 416px. Phase 7D.3 makes a same-resolution comparison and checks the end-to-end hybrid pipeline before any promotion decision. [Training curve](phase-7d2-training.png).

Ultralytics' automatic optimizer selected AdamW at initial learning rate 0.002 and ignored the requested `lr0=0.001`; this is recorded as a possible reason for the early decline and should be controlled explicitly in any future experiment. No second training cycle was run.

The candidate checkpoint remains separate in ignored `runs/yolo-phase7d/weights/best.pt` (SHA-256 `4465a17a37fb8fee0c4188ab04486f3aad1bde007b59d04aa762503b137f74c7`). The Phase 6A source checkpoint hash and reserved holdout manifest hash matched before and after the run. Raw training history, summary, and GPU trace are under ignored `runs/`.
