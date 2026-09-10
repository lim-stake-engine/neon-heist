#!/usr/bin/env python3
"""Create deterministic hashes for the complete local draft math delivery."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path


REQUIRED = (
    "books_base.jsonl.zst", "books_bonus.jsonl.zst",
    "lookUpTable_base_0.csv", "lookUpTable_bonus_0.csv",
    "index.json", "rules.v1.json", "shared_kernel.jsonl.zst",
    "math-report.json", "shared-scenario-report.json", "session-report.json",
    "DRAFT_NOT_FOR_PUBLICATION",
)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dir", type=Path, default=Path("math/output/draft"))
    parser.add_argument("--release-manifest", type=Path, default=Path("release/math-artifacts.json"))
    args = parser.parse_args()
    missing = [name for name in REQUIRED if not (args.dir / name).is_file()]
    if missing:
        raise ValueError(f"MISSING_MATH_ARTIFACTS:{','.join(missing)}")
    artifacts = [{"file": name, "bytes": (args.dir / name).stat().st_size, "sha256": sha256(args.dir / name)} for name in REQUIRED]
    checksums = "".join(f"{item['sha256']}  {item['file']}\n" for item in artifacts)
    (args.dir / "checksums.sha256").write_text(checksums, encoding="utf-8")
    manifest = {
        "status": "DRAFT_NOT_FOR_PUBLICATION",
        "artifactDirectory": str(args.dir),
        "reproduce": "python3 math/generate_catalog.py --count 100000 --output math/output/draft",
        "artifacts": artifacts,
    }
    args.release_manifest.parent.mkdir(parents=True, exist_ok=True)
    args.release_manifest.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"status": "PASS", "artifacts": len(artifacts), "bytes": sum(item["bytes"] for item in artifacts)}))


if __name__ == "__main__":
    main()
