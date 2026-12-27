import csv
import math
import random
from collections import Counter, defaultdict
from pathlib import PurePosixPath
from zipfile import BadZipFile, ZipFile

import yaml
from PIL import Image

from scripts.prepare_dataset import DuplicateIndex, fingerprint
from waste_data import CLASSES, DATA, decode_rgb


SOURCES = DATA / "detection_sources"
OUTPUT = DATA / "detection"
PRIMARY = "garbage-detection.zip"
EVENT = "posteventwaste.zip"
EVENT_LABELS = ("excluded", "organic", "excluded", "glass", "metal", "paper", "plastic", "excluded")
CAP = 420
SEED = 42


def read_boxes(text, names):
    boxes = []
    excluded = False
    for line in text.splitlines():
        if not line.strip():
            continue
        label, x, y, w, h = line.split()
        index = int(label)
        if not 0 <= index < len(names):
            raise ValueError("Invalid class ID")
        material = names[index]
        excluded |= material not in CLASSES
        x, y, w, h = map(float, (x, y, w, h))
        if not all(map(math.isfinite, (x, y, w, h))) or w <= 0 or h <= 0:
            raise ValueError("Invalid box geometry")
        left, top = max(0, x - w / 2), max(0, y - h / 2)
        right, bottom = min(1, x + w / 2), min(1, y + h / 2)
        if left >= right or top >= bottom:
            raise ValueError("Box is outside the image")
        boxes.append((material, (left + right) / 2, (top + bottom) / 2, right - left, bottom - top))
    return [] if excluded else boxes


def collect(dupes, groups):
    rows = []
    skipped = Counter()
    originals = {}
    for filename in (PRIMARY, EVENT):
        event = filename == EVENT
        with ZipFile(SOURCES / filename) as archive:
            if event:
                names = EVENT_LABELS
            else:
                config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
                source = yaml.safe_load(archive.read(config))
                names = [name.lower().replace("biodegradable", "organic") for name in source["names"]]
            for member in sorted(archive.namelist()):
                path = PurePosixPath(member)
                if path.suffix.lower() not in (".jpg", ".jpeg", ".png"):
                    continue
                label = (
                    PurePosixPath("Labels", path.with_suffix(".txt").name)
                    if event else path.parent.parent / "labels" / path.with_suffix(".txt").name
                )
                try:
                    boxes = read_boxes(archive.read(str(label)).decode("utf-8-sig"), names)
                    if not boxes:
                        skipped["empty or out-of-scope annotation"] += 1
                        continue
                    with archive.open(member) as stream:
                        image = decode_rgb(stream)
                except (KeyError, ValueError, OSError, BadZipFile, Image.DecompressionBombError):
                    skipped["invalid image or annotation"] += 1
                    continue
                if min(image.size) < 32:
                    skipped["undersized"] += 1
                    continue
                fp = fingerprint(image)
                index = len(dupes.parents)
                dupes.add(*fp)
                original = path.name.split(".rf.", 1)[0].lower() if not event else member
                previous = originals.setdefault((filename, original), index)
                dupes.parents[dupes.root(index)] = dupes.root(previous)
                upstream_test = not event and path.parent.parent.name == "test"
                rows.append((index, filename, member, upstream_test, fp[0], boxes))

    for row in rows:
        groups[dupes.root(row[0])].append(row)
    return skipped


def classifier_fingerprints(dupes):
    with (DATA / "manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = list(csv.DictReader(stream))
    for filename in sorted({row["archive"] for row in rows}):
        with ZipFile(DATA / "raw" / filename) as archive:
            for row in rows:
                if row["archive"] == filename:
                    with archive.open(row["member"]) as image:
                        dupes.add(*fingerprint(decode_rgb(image)))
    return len(dupes.parents)


def split_groups(groups, classifier_roots, skipped):
    pools = defaultdict(list)
    candidates = []
    for root, group in groups.items():
        if root in classifier_roots:
            skipped["overlap with classifier manifest"] += len(group)
            continue
        skipped["duplicate or same source original"] += len(group) - 1
        row = min(group, key=lambda row: (not row[3], row[1] == EVENT, row[2]))
        if row[1] == EVENT:
            yield "train", row
        else:
            candidates.append(row)
    counts = Counter(material for row in candidates for material in {box[0] for box in row[-1]})
    for row in candidates:
        label = min({box[0] for box in row[-1]}, key=lambda label: (counts[label], label))
        pools[label].append(row)

    rng = random.Random(SEED)
    for label in CLASSES:
        held = [row for row in pools[label] if row[3]]
        available = [row for row in pools[label] if not row[3]]
        rng.shuffle(held)
        rng.shuffle(available)
        total = min(CAP, len(available) + len(held))
        eval_size = round(total * 0.15)
        # Preserve upstream test membership, even when it cannot fill the target quota.
        test = held[:eval_size]
        fill = max(0, eval_size - len(test))
        test += available[:fill]
        val = available[fill:fill + eval_size]
        train = available[fill + eval_size:fill + eval_size + total - 2 * eval_size]
        skipped["beyond stratified cap or reserved upstream test"] += len(pools[label]) - len(train + val + test)
        for split, bucket in (("train", train), ("val", val), ("test", test)):
            for row in bucket:
                yield split, row


def main():
    if OUTPUT.exists():
        raise FileExistsError(f"Move the previous output aside before preparing again: {OUTPUT}")
    dupes = DuplicateIndex()
    classifier_count = classifier_fingerprints(dupes)
    groups = defaultdict(list)
    skipped = collect(dupes, groups)
    classifier_roots = {dupes.root(index) for index in range(classifier_count)}
    assignments = list(split_groups(groups, classifier_roots, skipped))
    for split in ("train", "val", "test"):
        coverage = {box[0] for assigned, row in assignments if assigned == split for box in row[-1]}
        if coverage != set(CLASSES):
            raise ValueError(f"{split} has incomplete material coverage: {coverage}")
        for kind in ("images", "labels"):
            (OUTPUT / kind / split).mkdir(parents=True)

    counts = Counter()
    materials = defaultdict(Counter)
    sources = Counter()
    with (OUTPUT / "manifest.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(("split", "image", "archive", "member", "pixel_sha256"))
        for source in (PRIMARY, EVENT):
            with ZipFile(SOURCES / source) as archive:
                for split, (index, filename, member, _, digest, boxes) in assignments:
                    if filename != source:
                        continue
                    stem = f"{index:06}"
                    suffix = PurePosixPath(member).suffix.lower()
                    image = OUTPUT / "images" / split / f"{stem}{suffix}"
                    image.write_bytes(archive.read(member))
                    labels = {"0 " + " ".join(f"{value:.8f}" for value in box[1:]) for box in boxes}
                    (OUTPUT / "labels" / split / f"{stem}.txt").write_text("\n".join(sorted(labels)) + "\n")
                    writer.writerow((split, image.relative_to(OUTPUT).as_posix(), source, member, digest))
                    counts[split] += 1
                    sources[source, split] += 1
                    materials[split].update(box[0] for box in boxes)
    config = {"path": OUTPUT.as_posix(), "train": "images/train", "val": "images/val", "names": {0: "waste"}}
    (OUTPUT / "train.yaml").write_text(yaml.safe_dump(config, sort_keys=False))
    (OUTPUT / "phase5.yaml").write_text(yaml.safe_dump({**config, "test": "images/test"}, sort_keys=False))
    print(f"Images: {dict(counts)}\nSources: {dict(sources)}\nSource material boxes: {dict(materials)}")
    print(f"Excluded: {dict(skipped)}")


if __name__ == "__main__":
    main()
