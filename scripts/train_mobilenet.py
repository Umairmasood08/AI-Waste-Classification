import argparse
import hashlib
import json
import random
import subprocess
from itertools import islice
from pathlib import Path
from time import perf_counter

import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision.models import MobileNet_V2_Weights, mobilenet_v2

from waste_data import CLASSES, DATA, WasteDataset


ROOT = DATA.parent
NUM_CLASSES = len(CLASSES)


def training_stage(model, fine_tune):
    model.train()
    model.features.requires_grad_(False)
    if fine_tune:
        model.features[14:].requires_grad_(True)
        model.features[:14].eval()
    else:
        model.features.eval()


def train_epoch(model, batches, optimizer, loss_fn):
    total_loss = torch.zeros((), device="cuda")
    seen = 0
    for images, labels in batches:
        images = images.cuda(non_blocking=True)
        labels = labels.cuda(non_blocking=True)
        optimizer.zero_grad(set_to_none=True)
        loss = loss_fn(model(images), labels)
        loss.backward()
        optimizer.step()
        total_loss += loss.detach() * len(labels)
        seen += len(labels)
    mean_loss = total_loss.item() / seen
    if not torch.isfinite(total_loss).item():
        raise RuntimeError("Training loss is not finite")
    return mean_loss, seen


@torch.inference_mode()
def evaluate(model, batches):
    model.eval()
    confusion = torch.zeros(NUM_CLASSES ** 2, dtype=torch.int64)
    for images, labels in batches:
        predicted = model(images.cuda(non_blocking=True)).argmax(dim=1).cpu()
        confusion += torch.bincount(labels * NUM_CLASSES + predicted, minlength=NUM_CLASSES ** 2)
    confusion = confusion.view(NUM_CLASSES, NUM_CLASSES)
    correct = confusion.diag()
    f1 = 2 * correct / (confusion.sum(0) + confusion.sum(1)).clamp_min(1)
    return {
        "accuracy": (correct.sum() / confusion.sum()).item(),
        "macro_f1": f1.mean().item(),
        "class_f1": dict(zip(CLASSES, f1.tolist(), strict=True)),
        "confusion_matrix": confusion.tolist(),
    }


def benchmark(model, batches, loss_fn, output):
    trace = output / "gpu.csv"
    results = []
    with trace.open("w", encoding="utf-8") as file:
        monitor = subprocess.Popen(
            ["nvidia-smi", "--query-gpu=timestamp,utilization.gpu,memory.used",
             "--format=csv", "-lms", "500"],
            stdout=file, stderr=subprocess.STDOUT,
        )
        try:
            for fine_tune in (False, True):
                training_stage(model, fine_tune)
                optimizer = torch.optim.AdamW(
                    (p for p in model.parameters() if p.requires_grad),
                    lr=1e-4 if fine_tune else 1e-3,
                )
                iterator = iter(batches)
                train_epoch(model, islice(iterator, 4), optimizer, loss_fn)
                torch.cuda.synchronize()
                torch.cuda.reset_peak_memory_stats()
                start = perf_counter()
                loss, seen = train_epoch(model, islice(iterator, 24), optimizer, loss_fn)
                elapsed = perf_counter() - start
                result = {
                    "stage": "fine-tune" if fine_tune else "head",
                    "seconds": elapsed,
                    "images": seen,
                    "images_per_second": seen / elapsed,
                    "peak_allocated_mib": torch.cuda.max_memory_allocated() / 2**20,
                    "peak_reserved_mib": torch.cuda.max_memory_reserved() / 2**20,
                    "loss": loss,
                }
                results.append(result)
                print(json.dumps(result), flush=True)
        finally:
            monitor.terminate()
            monitor.wait()
    (output / "benchmark.json").write_text(json.dumps(results, indent=2), encoding="utf-8")


def fit(model, loaders, loss_fn, args):
    manifest_hash = hashlib.sha256((DATA / "manifest.csv").read_bytes()).hexdigest()
    history = []
    for fine_tune, epochs in ((False, args.head_epochs), (True, args.fine_epochs)):
        stage = "fine-tune" if fine_tune else "head"
        best_key = (-1, -1)
        checkpoint = args.output / f"{stage}.pt"
        training_stage(model, fine_tune)
        optimizer = torch.optim.AdamW(
            (p for p in model.parameters() if p.requires_grad),
            lr=1e-4 if fine_tune else 1e-3,
        )
        for epoch in range(1, epochs + 1):
            training_stage(model, fine_tune)
            start = perf_counter()
            loss, _ = train_epoch(model, loaders["train"], optimizer, loss_fn)
            metrics = evaluate(model, loaders["val"])
            record = {"stage": stage, "epoch": epoch, "train_loss": loss,
                      "seconds": perf_counter() - start, "validation": metrics}
            history.append(record)
            print(json.dumps(record), flush=True)
            key = metrics["macro_f1"], metrics["accuracy"]
            if key > best_key:
                best_key = key
                torch.save({"model": model.state_dict(), "classes": CLASSES,
                            "manifest_sha256": manifest_hash, "validation": metrics}, checkpoint)
            (args.output / "history.json").write_text(json.dumps(history, indent=2), encoding="utf-8")
        model.load_state_dict(torch.load(checkpoint, map_location="cuda", weights_only=True)["model"])

    metrics = evaluate(model, loaders["test"])
    result = {"classes": CLASSES, "manifest_sha256": manifest_hash, "test": metrics}
    (args.output / "test.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result), flush=True)


def main():
    parser = argparse.ArgumentParser(description="Benchmark or fine-tune MobileNetV2 on CUDA.")
    parser.add_argument("--benchmark", action="store_true")
    parser.add_argument("--batch-size", type=int, choices=(8, 16), default=16)
    parser.add_argument("--head-epochs", type=int, default=4, choices=range(1, 21), metavar="N")
    parser.add_argument("--fine-epochs", type=int, default=6, choices=range(1, 31), metavar="N")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if not torch.cuda.is_available():
        parser.error("CUDA is unavailable in this environment")
    args.output.mkdir(parents=True, exist_ok=False)

    random.seed(42)
    torch.manual_seed(42)
    torch.set_num_threads(2)
    torch.hub.set_dir(str(ROOT / "weights" / "torch"))
    model = mobilenet_v2(weights=MobileNet_V2_Weights.DEFAULT)
    model.classifier[1] = nn.Linear(model.last_channel, NUM_CLASSES)
    model.cuda()
    print(f"{torch.__version__}, CUDA {torch.version.cuda}, {torch.cuda.get_device_name()}, "
          f"batch size {args.batch_size}, FP32", flush=True)
    loaders = {}
    splits = ("train",) if args.benchmark else ("train", "val", "test")
    for split in splits:
        loaders[split] = DataLoader(
            WasteDataset(split), batch_size=args.batch_size, shuffle=split == "train",
            num_workers=2, persistent_workers=True, pin_memory=True,
        )
    loss_fn = nn.CrossEntropyLoss()
    if args.benchmark:
        benchmark(model, loaders["train"], loss_fn, args.output)
    else:
        fit(model, loaders, loss_fn, args)


if __name__ == "__main__":
    main()
