#!/usr/bin/env python3
"""Create the Windows delivery ZIP with UTF-8 filenames and verify it.

The old tar.exe-based packaging wrote Chinese entry names without the ZIP
UTF-8 flag, which garbled them in Windows Explorer. Python's zipfile sets the
flag automatically for non-ASCII names.
"""
from __future__ import annotations

import argparse
import json
import sys
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
EXCLUDED_PARTS = {"node_modules", "artifacts", ".git", "logs", "saves"}
EXCLUDED_NAMES = {".game-server.pid", "docs/COMMERCIALIZATION.md"}
EXCLUDED_SUFFIXES = {".zip"}


def excluded(relative: Path) -> bool:
    if any(part in EXCLUDED_PARTS for part in relative.parts):
        return True
    if relative.as_posix() in EXCLUDED_NAMES:
        return True
    return relative.suffix.lower() in EXCLUDED_SUFFIXES


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--label", default="十三谜题修订版")
    parser.add_argument("--out-dir", default=str(ROOT.parent / "交付"))
    args = parser.parse_args()
    version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"后室回声_v{version}_{args.label}.zip"

    files = sorted(
        path
        for path in ROOT.rglob("*")
        if path.is_file() and not path.is_symlink() and not excluded(path.relative_to(ROOT))
    )
    if not files:
        print("no files to package", file=sys.stderr)
        return 1

    tmp_path = out_path.with_suffix(out_path.suffix + ".tmp")
    with zipfile.ZipFile(tmp_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in files:
            relative = path.relative_to(ROOT)
            archive.write(path, f"backrooms-echo/{relative.as_posix()}")
    tmp_path.replace(out_path)

    with zipfile.ZipFile(out_path) as archive:
        bad = archive.testzip()
        if bad is not None:
            print(f"corrupt entry: {bad}", file=sys.stderr)
            return 1
        names = archive.namelist()
        non_ascii = [(info.filename, info.flag_bits) for info in archive.infolist() if not info.filename.isascii()]
        for name, flags in non_ascii:
            if not flags & 0x800:
                print(f"missing UTF-8 flag: {name}", file=sys.stderr)
                return 1
        forbidden = [name for name in names if any(part in name.split("/") for part in EXCLUDED_PARTS)]
        if forbidden:
            print(f"excluded content leaked into archive: {forbidden[:3]}", file=sys.stderr)
            return 1
        print(f"wrote {out_path.name}: {len(names)} entries, {out_path.stat().st_size / 1024 / 1024:.1f} MiB")
        print(f"UTF-8 flagged non-ASCII entries ({len(non_ascii)}):")
        for name, flags in non_ascii:
            if name.count("/") == 1:
                print(f"  {name}  (flags=0x{flags:x})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
