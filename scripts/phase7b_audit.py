"""Read-only dataset audit and reservation of unused same-source holdout images."""

import csv
import json
from collections import Counter, defaultdict
from pathlib import PurePosixPath
from zipfile import ZipFile

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import yaml
from PIL import Image, ImageDraw

from scripts.prepare_dataset import DuplicateIndex, fingerprint
from scripts.prepare_detection import classifier_fingerprints, read_boxes
from waste_data import CLASSES, DATA, decode_rgb


ROOT = DATA.parent
OUT = ROOT / "runs/phase7b"
ARCHIVE = DATA / "detection_sources/garbage-detection.zip"


def original(member):
    return PurePosixPath(member).name.split(".rf.", 1)[0].lower()


def main():
    OUT.mkdir(exist_ok=True)
    with (DATA / "detection/manifest.csv").open(newline="", encoding="utf-8") as stream:
        rows = list(csv.DictReader(stream))
    split_names = defaultdict(set)
    hashes = defaultdict(set)
    originals = defaultdict(set)
    material = defaultdict(Counter)
    issues = Counter()
    quality = defaultdict(list)
    thumbs = []
    review_images = []
    review_counts = Counter()
    duplicate_index = DuplicateIndex()
    with ZipFile(ARCHIVE) as archive:
        config, = [name for name in archive.namelist() if name.endswith("/data.yaml")]
        names = [name.lower().replace("biodegradable", "organic")
                 for name in yaml.safe_load(archive.read(config))["names"]]
        for row in rows:
            split = row["split"]
            path = DATA / "detection" / row["image"]
            with path.open("rb") as stream:
                image = decode_rgb(stream)
            digest, thumb, signature = fingerprint(image)
            duplicate_index.add(digest, thumb, signature)
            if digest != row["pixel_sha256"]:
                issues["manifest hash mismatch"] += 1
            hashes[digest].add(split)
            if row["archive"] == ARCHIVE.name:
                originals[original(row["member"])].add(split)
            label_file = DATA / "detection/labels" / split / (path.stem + ".txt")
            if not label_file.exists():
                issues["missing prepared label file"] += 1
                continue
            lines = label_file.read_text().splitlines()
            if not lines:
                issues["empty prepared label file"] += 1
            for line in lines:
                fields = line.split()
                try:
                    class_id, x, y, width, height = map(float, fields)
                    if len(fields) != 5 or class_id != 0 or width <= 0 or height <= 0 or min(x-width/2, y-height/2) < -1e-6 or max(x+width/2, y+height/2) > 1.000001:
                        issues["invalid prepared box"] += 1
                except ValueError:
                    issues["invalid prepared box"] += 1
            if row["archive"] == ARCHIVE.name:
                path_in_zip = PurePosixPath(row["member"])
                source_label = path_in_zip.parent.parent / "labels" / path_in_zip.with_suffix(".txt").name
                source = read_boxes(archive.read(str(source_label)).decode("utf-8-sig"), names)
                if len({"0 " + " ".join(f"{v:.8f}" for v in box[1:]) for box in source}) != len(lines):
                    issues["source/prepared box count mismatch"] += 1
                material[split].update(box[0] for box in source)
            gray = np.asarray(image.convert("L").resize((64, 64)))
            quality["mean_brightness"].append(float(gray.mean()))
            quality["short_side"].append(min(image.size))
            if gray.mean() < 35:
                issues["very dark image (<35/255)"] += 1
            if gray.mean() > 220:
                issues["very bright image (>220/255)"] += 1
            if min(image.size) < 128:
                issues["short side <128 pixels"] += 1
            if split == "val" and row["archive"] == ARCHIVE.name:
                category = "bright" if gray.mean() > 220 else "dark" if gray.mean() < 35 else "normal"
                quota = {"bright": 4, "dark": 2, "normal": 2}[category]
                if review_counts[category] < quota:
                    marked = image.copy()
                    draw = ImageDraw.Draw(marked)
                    for _, x, y, width, height in source:
                        draw.rectangle(((x-width/2)*image.width, (y-height/2)*image.height,
                                        (x+width/2)*image.width, (y+height/2)*image.height),
                                       outline="lime", width=3)
                    marked.thumbnail((300, 225))
                    review_images.append((category, path.name, marked))
                    review_counts[category] += 1
            if split == "val" and len(thumbs) < 12:
                small = image.copy()
                small.thumbnail((200, 150))
                thumbs.append((path.name, small))
            split_names[split].add(path.name)
        groups = defaultdict(set)
        for index, row in enumerate(rows):
            groups[duplicate_index.root(index)].add(row["split"])
        issues["cross-split exact duplicate groups"] = sum(len(v) > 1 for v in hashes.values())
        issues["cross-split near duplicate groups"] = sum(len(v) > 1 for v in groups.values())
        issues["cross-split source-original groups"] = sum(len(v) > 1 for v in originals.values())

        # Reserve unused export images. No inference or evaluation is run on these.
        # Include every classifier image in the exclusion index before reserving.
        base_count = classifier_fingerprints(duplicate_index)
        selected_originals = set(originals)
        selected_hashes = set(duplicate_index.exact)
        reserved_roots = set()
        strata = Counter()
        candidates = []
        for member in sorted(archive.namelist()):
            path = PurePosixPath(member)
            if path.parent.name != "images" or path.suffix.lower() not in (".jpg", ".jpeg", ".png"):
                continue
            if original(member) in selected_originals:
                continue
            label = path.parent.parent / "labels" / path.with_suffix(".txt").name
            try:
                boxes = read_boxes(archive.read(str(label)).decode("utf-8-sig"), names)
                if not boxes:
                    continue
                eligible = sorted({box[0] for box in boxes if strata[box[0]] < 20},
                                  key=lambda name: (strata[name], name))
                if not eligible:
                    continue
                with archive.open(member) as stream:
                    image = decode_rgb(stream)
            except (KeyError, OSError, ValueError):
                continue
            digest, thumb, signature = fingerprint(image)
            if digest in selected_hashes:
                continue
            prior_roots = {duplicate_index.root(index) for index in range(base_count)}
            duplicate_index.add(digest, thumb, signature)
            new_root = duplicate_index.root(len(duplicate_index.parents)-1)
            if new_root in prior_roots or new_root in reserved_roots:
                continue
            candidates.append({"archive": ARCHIVE.name, "member": member,
                               "upstream_split": path.parent.parent.name,
                               "pixel_sha256": digest, "box_count": len(boxes),
                               "materials": sorted({box[0] for box in boxes}),
                               "stratum": eligible[0]})
            strata[eligible[0]] += 1
            selected_originals.add(original(member))
            selected_hashes.add(digest)
            reserved_roots.add(new_root)
            if len(candidates) == 100:
                break
    holdout = DATA / "phase7-reserved"
    holdout.mkdir(exist_ok=True)
    (holdout / "manifest.json").write_text(json.dumps(candidates, indent=2) + "\n")
    summary = {"images": {key: len(value) for key, value in split_names.items()},
               "source_material_boxes": {key: dict(value) for key, value in material.items()},
               "issues": dict(issues), "reserved_unused_export_images": len(candidates),
               "reserved_strata": dict(strata),
               "reserved_upstream_splits": dict(Counter(row["upstream_split"] for row in candidates)),
               "reserved_material_image_coverage": dict(Counter(label for row in candidates for label in row["materials"])),
               "reserved_limit": "same source as current validation/test, so not an external-domain test"}
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    fig, axis = plt.subplots(figsize=(8, 4), layout="constrained")
    for split, counter in material.items():
        axis.plot(CLASSES, [counter[label] for label in CLASSES], marker="o", label=split)
    axis.set_ylabel("Source material boxes")
    axis.legend()
    fig.savefig(ROOT / "reports/phase-7b-imbalance.png", dpi=150)
    plt.close(fig)
    sheet = Image.new("RGB", (800, 4 * 180), "white")
    for index, (name, image) in enumerate(thumbs):
        x, y = index % 4 * 200, index // 4 * 180
        sheet.paste(image, (x, y))
        ImageDraw.Draw(sheet).text((x, y + 152), name, fill="black")
    sheet.save(ROOT / "reports/phase-7b-image-audit.jpg", quality=88)
    fig, axes = plt.subplots(2, 4, figsize=(12, 6), layout="constrained")
    for axis, (category, name, marked) in zip(axes.flat, review_images):
        axis.imshow(marked)
        axis.set_title(f"{category}: {name}", fontsize=8)
        axis.axis("off")
    for axis in list(axes.flat)[len(review_images):]:
        axis.axis("off")
    fig.savefig(ROOT / "reports/phase-7b-annotation-review.jpg", dpi=120)
    plt.close(fig)
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
