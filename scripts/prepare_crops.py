import csv
import hashlib
import json
from collections import Counter
from pathlib import PurePosixPath
from zipfile import ZipFile

import yaml

from scripts.prepare_detection import EVENT_LABELS, EVENT, PRIMARY, SOURCES
from waste_data import CLASSES, DATA, decode_rgb


OUT = DATA / "crops"
MIN_SIDE = 24
MIN_AREA = 0.0004


def source_boxes(archive, member, names):
    path = PurePosixPath(member)
    label = (
        PurePosixPath("Labels", path.with_suffix(".txt").name)
        if path.parts[0] == "Images"
        else path.parent.parent / "labels" / path.with_suffix(".txt").name
    )
    return [line.split() for line in archive.read(str(label)).decode("utf-8-sig").splitlines()]


def main():
    if OUT.exists():
        raise FileExistsError(f"Crop output already exists: {OUT}")
    OUT.mkdir(parents=True)
    with (DATA / "detection" / "manifest.csv").open(newline="", encoding="utf-8") as stream:
        detection = list(csv.DictReader(stream))
    with (DATA / "manifest.csv").open(newline="", encoding="utf-8") as stream:
        classification = list(csv.DictReader(stream))
    assert len({row["pixel_sha256"] for row in detection}) == len(detection)
    assert not {row["pixel_sha256"] for row in detection} & {
        row["pixel_sha256"] for row in classification
    }

    counts = Counter()
    skipped = Counter()
    entries = []
    for source in (PRIMARY, EVENT):
        with ZipFile(SOURCES / source) as archive:
            if source == EVENT:
                names = EVENT_LABELS
            else:
                config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
                names = [
                    name.lower().replace("biodegradable", "organic")
                    for name in yaml.safe_load(archive.read(config))["names"]
                ]
            for row in detection:
                if row["archive"] != source or row["split"] == "test":
                    continue
                with archive.open(row["member"]) as stream:
                    image = decode_rgb(stream)
                for index, fields in enumerate(source_boxes(archive, row["member"], names)):
                    label = names[int(fields[0])]
                    if label not in CLASSES:
                        skipped["ambiguous or out-of-scope label"] += 1
                        continue
                    x, y, w, h = map(float, fields[1:])
                    if w * h < MIN_AREA:
                        skipped["tiny annotated area"] += 1
                        continue
                    left = max(0, round((x - w / 2) * image.width))
                    top = max(0, round((y - h / 2) * image.height))
                    right = min(image.width, round((x + w / 2) * image.width))
                    bottom = min(image.height, round((y + h / 2) * image.height))
                    if min(right - left, bottom - top) < MIN_SIDE:
                        skipped["tiny crop"] += 1
                        continue
                    crop = image.crop((left, top, right, bottom))
                    name = f"{row['pixel_sha256'][:16]}-{index:03}.jpg"
                    path = OUT / row["split"] / label / name
                    path.parent.mkdir(parents=True, exist_ok=True)
                    crop.save(path, quality=92)
                    entries.append((row["split"], label, str(path.relative_to(DATA)),
                                    row["pixel_sha256"], source))
                    counts[row["split"], label] += 1
    with (OUT / "manifest.csv").open("w", newline="", encoding="utf-8") as stream:
        writer = csv.writer(stream)
        writer.writerow(("split", "label", "path", "source_pixel_sha256", "source_archive"))
        writer.writerows(entries)
    assert {row[0] for row in entries} == {"train", "val"}
    assert not {row[3] for row in entries if row[0] == "train"} & {
        row[3] for row in entries if row[0] == "val"
    }
    summary = {"counts": {f"{split}/{label}": count for (split, label), count in sorted(counts.items())},
               "excluded": dict(skipped),
               "detection_manifest_sha256": hashlib.sha256(
                   (DATA / "detection" / "manifest.csv").read_bytes()
               ).hexdigest()}
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
