import csv
import os
from pathlib import Path
from zipfile import ZipFile

from PIL import Image, ImageOps
from torch.utils.data import Dataset
from torchvision import transforms
from torchvision.models import MobileNet_V2_Weights


DATA = Path(__file__).resolve().parent / "data"
CLASSES = ("plastic", "paper", "glass", "metal", "organic")
SPLITS = ("train", "val", "test")


def decode_rgb(stream):
    with Image.open(stream) as image:
        return ImageOps.exif_transpose(image).convert("RGB")


class WasteDataset(Dataset):
    """Read one split from the manifest and decode images from the original ZIPs."""

    def __init__(self, split, manifest=DATA / "manifest.csv", raw=DATA / "raw"):
        if split not in SPLITS:
            raise ValueError(f"Unknown split: {split}")
        with Path(manifest).open(encoding="utf-8", newline="") as stream:
            self.rows = [row for row in csv.DictReader(stream) if row["split"] == split]
        self.raw = Path(raw)
        self.archives = {}
        self.pid = None

        preset = MobileNet_V2_Weights.DEFAULT.transforms()
        self.transform = preset
        if split == "train":
            self.transform = transforms.Compose([
                transforms.RandomResizedCrop(224, scale=(0.8, 1.0), interpolation=preset.interpolation),
                transforms.RandomHorizontalFlip(),
                transforms.ToTensor(),
                transforms.Normalize(preset.mean, preset.std),
            ])

    def __len__(self):
        return len(self.rows)

    def __getstate__(self):
        # Windows DataLoader workers open their own ZIP handles.
        return {**self.__dict__, "archives": {}, "pid": None}

    def __getitem__(self, index):
        if self.pid != os.getpid():
            self.close()
            self.pid = os.getpid()
        row = self.rows[index]
        filename = row["archive"]
        if filename not in self.archives:
            self.archives[filename] = ZipFile(self.raw / filename)
        with self.archives[filename].open(row["member"]) as stream:
            image = decode_rgb(stream)
        return self.transform(image), CLASSES.index(row["label"])

    def close(self):
        for archive in self.archives.values():
            archive.close()
        self.archives.clear()
