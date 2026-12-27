import csv
import hashlib
import random
from collections import Counter, defaultdict
from pathlib import PurePosixPath
from zipfile import BadZipFile, ZipFile

import numpy as np
from PIL import Image

from scripts.count_datasets import DATASETS
from waste_data import CLASSES, DATA, SPLITS, decode_rgb


SEED = 42
RATIOS = (70, 15, 15)
LABELS = {label: label for label in CLASSES}
LABELS.update({"food organics": "organic", "vegetation": "organic"})
FIELDS = ("archive", "member", "label", "split", "pixel_sha256")


def fingerprint(image):
    pixels = hashlib.sha256(f"{image.width}x{image.height}:".encode())
    pixels.update(image.tobytes())
    thumb = np.asarray(image.resize((24, 24), Image.Resampling.BOX))
    gray = np.asarray(image.convert("L").resize((9, 8), Image.Resampling.LANCZOS))
    signature = int.from_bytes(np.packbits(gray[:, 1:] > gray[:, :-1]).tobytes(), "big")
    return pixels.hexdigest(), thumb, signature


class DuplicateIndex:
    def __init__(self):
        self.parents = []
        self.buckets = defaultdict(list)
        self.exact = {}
        self.signatures = []
        self.thumbnails = []

    def root(self, index):
        while self.parents[index] != index:
            self.parents[index] = self.parents[self.parents[index]]
            index = self.parents[index]
        return index

    def add(self, digest, thumb, signature):
        index = len(self.parents)
        self.parents.append(index)
        self.signatures.append(signature)
        self.thumbnails.append(thumb)
        exact = self.exact.setdefault(digest, index)
        # Five disjoint chunks guarantee a shared chunk at Hamming distance <= 4.
        keys = [(shift, (signature >> shift) & 8191) for shift in range(0, 64, 13)]
        candidates = {other for key in keys for other in self.buckets[key]}
        self.parents[index] = self.root(exact)
        for other in sorted(candidates):
            if (signature ^ self.signatures[other]).bit_count() <= 4:
                delta = thumb.astype(np.float32) - self.thumbnails[other]
                if np.mean(delta ** 2) <= 25:
                    self.parents[self.root(index)] = self.root(other)
        for key in keys:
            self.buckets[key].append(index)


def collect():
    rows = []
    removed = Counter()
    duplicates = DuplicateIndex()
    for filename, image_root in DATASETS:
        with ZipFile(DATA / "raw" / filename) as archive:
            for entry in sorted(archive.infolist(), key=lambda item: item.filename):
                path = PurePosixPath(entry.filename)
                if path.parent.parent.name != image_root or path.name.startswith("."):
                    continue
                if path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                    continue
                label = LABELS.get(path.parent.name.lower())
                if label is None:
                    removed["out of scope"] += 1
                    continue
                try:
                    with archive.open(entry) as stream:
                        image = decode_rgb(stream)
                except (OSError, ValueError, BadZipFile, Image.DecompressionBombError):
                    removed["corrupt"] += 1
                    continue
                if min(image.size) < 64 or max(hi - lo for lo, hi in image.getextrema()) < 8:
                    removed["unsuitable"] += 1
                    continue
                digest, thumb, signature = fingerprint(image)
                duplicates.add(digest, thumb, signature)
                rows.append(dict(archive=filename, member=entry.filename, label=label, pixel_sha256=digest))

    groups = defaultdict(list)
    for index, row in enumerate(rows):
        groups[duplicates.root(index)].append(row)
    kept = []
    for group in groups.values():
        if len({row["label"] for row in group}) > 1:
            removed["conflicting duplicate labels"] += len(group)
            continue
        kept.append(group[0])
        removed["exact duplicates"] += len(group) - len({row["pixel_sha256"] for row in group})
        removed["near duplicates"] += len({row["pixel_sha256"] for row in group}) - 1
    return kept, removed


def stratify(rows):
    rng = random.Random(SEED)
    for label in CLASSES:
        bucket = [row for row in rows if row["label"] == label]
        rng.shuffle(bucket)
        quotas = [len(bucket) * ratio for ratio in RATIOS]
        counts = [quota // 100 for quota in quotas]
        remainder_order = sorted(range(len(SPLITS)), key=lambda index: -(quotas[index] % 100))
        for index in remainder_order[:len(bucket) - sum(counts)]:
            counts[index] += 1
        if not all(counts):
            raise ValueError(f"Insufficient images to include {label} in every split")
        offset = 0
        for split, count in zip(SPLITS, counts, strict=True):
            for row in bucket[offset:offset + count]:
                yield {**row, "split": split}
            offset += count


def main():
    kept, removed = collect()
    rows = list(stratify(kept))
    output = DATA / "manifest.csv"
    temporary = output.with_suffix(".tmp")
    with temporary.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    temporary.replace(output)

    counts = Counter((row["label"], row["split"]) for row in rows)
    print("class          train    val   test  total")
    for label in CLASSES:
        values = [counts[label, split] for split in SPLITS]
        print(f"{label:12}" + "".join(f"{value:7}" for value in [*values, sum(values)]))
    sizes = Counter(row["split"] for row in rows)
    print(f"Total: {len(rows)} ({dict(sizes)})")
    print(f"Sources: {dict(Counter(row['archive'] for row in rows))}")
    reasons = ("out of scope", "corrupt", "unsuitable", "exact duplicates",
               "near duplicates", "conflicting duplicate labels")
    print(f"Excluded: {dict((reason, removed[reason]) for reason in reasons)}")


if __name__ == "__main__":
    main()
