"""One forward/backward memory probe without an optimizer step or saved weights."""

import json
import time

import torch
from ultralytics import YOLO

from waste_data import DATA


def tensors(value):
    if isinstance(value, torch.Tensor):
        return [value]
    if isinstance(value, (tuple, list)):
        return [tensor for item in value for tensor in tensors(item)]
    if isinstance(value, dict):
        return [tensor for item in value.values() for tensor in tensors(item)]
    return []


def main():
    torch.set_num_threads(2)
    model = YOLO(str(DATA.parent / "runs/yolo-phase6a/weights/best.pt")).model.cuda().train()
    for parameter in model.parameters():
        parameter.requires_grad_(True)
    result = {}
    for batch in (8, 4):
        model.zero_grad(set_to_none=True)
        torch.cuda.empty_cache()
        torch.cuda.reset_peak_memory_stats()
        started = time.perf_counter()
        try:
            image = torch.randn(batch, 3, 512, 512, device="cuda")
            outputs = tensors(model(image))
            sum(output.float().square().mean() for output in outputs).backward()
            torch.cuda.synchronize()
            result[str(batch)] = {"status": "ok", "seconds": time.perf_counter() - started,
                                  "peak_allocated_mib": torch.cuda.max_memory_allocated() / 2**20,
                                  "peak_reserved_mib": torch.cuda.max_memory_reserved() / 2**20}
        except torch.cuda.OutOfMemoryError:
            result[str(batch)] = {"status": "out of memory"}
        finally:
            model.zero_grad(set_to_none=True)
            if "outputs" in locals():
                del outputs
            if "image" in locals():
                del image
            torch.cuda.empty_cache()
    (DATA.parent / "runs/phase7d1/gpu-benchmark.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
