from collections import Counter
from pathlib import Path, PurePosixPath
from zipfile import ZipFile


RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
DATASETS = (
    ("realwaste.zip", "RealWaste"),
    ("trashnet-resized.zip", "dataset-resized"),
)


def main():
    for filename, image_root in DATASETS:
        counts = Counter()
        with ZipFile(RAW / filename) as archive:
            bad_member = archive.testzip()
            if bad_member:
                raise ValueError(f"{filename}: corrupt ZIP member {bad_member}")
            for name in archive.namelist():
                image = PurePosixPath(name)
                if image.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                    continue
                if image.parent.parent.name == image_root and not image.name.startswith("."):
                    counts[image.parent.name] += 1
        if not counts:
            raise ValueError(f"{filename}: no images found under {image_root}")
        print(f"{filename}: {counts.total()} images")
        for label, count in sorted(counts.items()):
            print(f"  {label}: {count}")


if __name__ == "__main__":
    main()
