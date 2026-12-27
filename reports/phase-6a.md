# Phase 6A YOLO11n optimization

The existing detection train and validation splits were reused at 416 pixels, batch size 8, and FP32 on the Quadro M1200. Training started from the same pretrained YOLO11n checkpoint as Phase 4. The run used a 50-epoch cap and early stopping patience of 10. It reached the cap in **92 minutes 5 seconds**. The best validation checkpoint was saved at epoch 45.

| Validation metric | Phase 4 | Phase 6A |
| --- | ---: | ---: |
| Precision | 0.7001 | 0.7542 |
| Recall | 0.5360 | 0.5274 |
| mAP50 | 0.6125 | 0.6447 |
| mAP50–95 | 0.3647 | 0.3989 |

![Validation mAP50–95 by epoch](phase-6a-curve.png)

The mAP50–95 gain is 0.0342, while recall is slightly lower. The saved checkpoint is `runs/yolo-phase6a/weights/best.pt` with SHA-256 `7dff2f476c7d2f21fc367751cde535d0ed9fa823849e6106b4c8e53af2af1b8c`. GPU memory peaked at 1,257 MiB allocated by PyTorch. The historical Phase 5 test metrics were not used for checkpoint selection.
