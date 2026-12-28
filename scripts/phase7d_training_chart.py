"""Plot the single Phase 7D detector run and summarize GPU monitor samples."""

import csv
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from waste_data import DATA


ROOT = DATA.parent
RUN = ROOT / "runs/yolo-phase7d"


def main():
    with (RUN / "results.csv").open(newline="", encoding="utf-8") as stream:
        rows = list(csv.DictReader(stream))
    epochs = [int(row["epoch"]) for row in rows]
    fig, axis = plt.subplots(figsize=(8, 4), layout="constrained")
    for key, label in (("metrics/mAP50(B)", "mAP50"),
                       ("metrics/mAP50-95(B)", "mAP50–95"),
                       ("metrics/recall(B)", "recall")):
        axis.plot(epochs, [float(row[key]) for row in rows], marker=".", label=label)
    axis.set(xlabel="Epoch", ylabel="Validation metric", ylim=(0, 1))
    axis.legend()
    fig.savefig(ROOT / "reports/phase-7d2-training.png", dpi=150)
    plt.close(fig)
    memory, utilization = [], []
    with (ROOT / "runs/yolo-phase7d.gpu.csv").open(encoding="utf-8") as stream:
        for row in csv.reader(stream):
            if len(row) != 3:
                continue
            try:
                utilization.append(int(row[1].strip().split()[0]))
                memory.append(int(row[2].strip().split()[0]))
            except ValueError:
                continue
    result = {"gpu_samples": len(memory), "gpu_peak_used_mib": max(memory) if memory else None,
              "gpu_mean_utilization_percent": sum(utilization)/len(utilization) if utilization else None}
    (RUN / "gpu-summary.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result))


if __name__ == "__main__":
    main()
