# Phase 3 MobileNetV2 results

The model trained locally on a Quadro M1200 using PyTorch 2.9.1+cu126 and batch size 16. Each stage checkpoint was selected by validation macro-F1, with accuracy as a tiebreaker.

| Stage | Selected epoch within stage | Validation accuracy | Validation macro-F1 |
| --- | ---: | ---: | ---: |
| Frozen backbone | 3 | 88.64% | 0.8923 |
| Fine-tuned | 6 | 94.63% | 0.9500 |

The selected fine-tuned checkpoint scored **93.53% accuracy** and **0.9386 macro-F1** on 819 held-out images, exceeding the targets of 80% and 0.75.

| Class | Precision | Recall | F1 | Support |
| --- | ---: | ---: | ---: | ---: |
| Plastic | 0.9154 | 0.8762 | 0.8954 | 210 |
| Paper | 0.9939 | 0.9878 | 0.9908 | 164 |
| Glass | 0.8477 | 0.9275 | 0.8858 | 138 |
| Metal | 0.9382 | 0.9278 | 0.9330 | 180 |
| Organic | 0.9921 | 0.9843 | 0.9881 | 127 |

## Test confusion matrix

Rows are true labels and columns are predicted labels.

| True label | Plastic | Paper | Glass | Metal | Organic |
| --- | ---: | ---: | ---: | ---: | ---: |
| Plastic | 184 | 1 | 19 | 5 | 1 |
| Paper | 0 | 162 | 0 | 2 | 0 |
| Glass | 7 | 0 | 128 | 3 | 0 |
| Metal | 9 | 0 | 4 | 167 | 0 |
| Organic | 1 | 0 | 0 | 1 | 125 |

## Training curves

The curves show training loss, validation accuracy and validation macro-F1 from the saved epoch history. The dashed line marks the transition to fine-tuning.

![MobileNetV2 training and validation curves](phase-3-curves.png)

## Verification

Both checkpoint metadata records match their best validation epochs and the prepared manifest. Test metrics were recomputed from the stored confusion matrix. The checkpoint files were preserved.

Selected checkpoint SHA-256: `9baefab909def37d6d4715bb23effbb55cdce3ad4ab8d47ac1e33e26bd0b1190`
