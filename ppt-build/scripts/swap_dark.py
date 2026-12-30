#!/usr/bin/env python3
"""
swap_dark.py — Replaces every light-mode screenshot embedded in the sales
deck with its dark-mode re-capture (mapped via image-map2.json + manual
mobile overrides), splitting the one image part shared between the
finance phone (slide 40) and the auditor phone (slide 41).

Run AFTER map_images2.py. Writes download/DE-CPM-Presentation.pptx
(a backup of the light deck goes to ppt-build/deck-light-backup.pptx).
"""
import hashlib
import io
import json
import os
import shutil

from pptx import Presentation
from pptx.oxml.ns import qn

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECT = os.path.dirname(ROOT)
DECK = os.path.join(PROJECT, "download", "DE-CPM-Presentation.pptx")
BACKUP = os.path.join(ROOT, "deck-light-backup.pptx")
MAP = os.path.join(ROOT, "image-map2.json")

# manual content-based overrides for the mobile shots (sha1 prefix -> file)
MOBILE_OVERRIDES = {
    "99c55f": "ppt-build/shots/mobile/m-vendor-requests.png",
    "243be3": "ppt-build/shots/mobile/m-vendor-dispatch.png",
    "226552": "ppt-build/shots/mobile/m-vendor-history.png",
    "971c65": "ppt-build/shots/mobile/m-engineer-home.png",
    "82fc65": "ppt-build/shots/mobile/m-engineer-actions.png",
    "06f1f8": "ppt-build/shots/mobile/m-engineer-requests.png",
    "ca6a3c": "ppt-build/shots/mobile/m-supervisor-home.png",
    "1c0e59": "ppt-build/shots/mobile/m-operator-tasks.png",
    "17da42": "ppt-build/shots/mobile/m-operator-shift.png",  # replaces the accidental loading screen
    "497d3c": "ppt-build/shots/mobile/m-manager-approvals.png",  # ManagerView w/ delegated approvals
    "db6489": "ppt-build/shots/mobile/m-manager-attendance.png",
}
SHARED_SHA_PREFIX = "56022b"
FINANCE_IMG = os.path.join(PROJECT, "ppt-build/shots/mobile/m-finance-home.png")
AUDITOR_IMG = os.path.join(PROJECT, "ppt-build/shots/mobile/m-auditor-home.png")
AUDITOR_SLIDE = 41  # the phone on this slide gets the auditor home


def sha1_of(blob: bytes) -> str:
    return hashlib.sha1(blob).hexdigest()


def main() -> None:
    shutil.copyfile(DECK, BACKUP)
    mapping = json.load(open(MAP))

    prs = Presentation(DECK)

    # resolve mapping: sha1 -> new file path
    repl = {}
    for m in mapping:
        sha = m["sha1"]
        ov = next((v for p, v in MOBILE_OVERRIDES.items() if sha.startswith(p)), None)
        if ov:
            repl[sha] = os.path.join(PROJECT, ov)
            continue
        f = m["file"]
        if not f.startswith("ppt-build/"):
            f = os.path.join("ppt-build", f)
        repl[sha] = os.path.join(PROJECT, f)

    # --- split the shared finance/auditor part first -----------------
    shared_full = next((k for k in repl if k.startswith(SHARED_SHA_PREFIX)), None)
    if shared_full:
        slide41 = prs.slides[AUDITOR_SLIDE - 1]
        img_part, rId = slide41.part.get_or_add_image_part(AUDITOR_IMG)
        split = 0
        for shape in slide41.shapes:
            if shape.shape_type == 13:
                try:
                    cur = sha1_of(shape.image.blob)
                except Exception:
                    continue
                if cur.startswith(SHARED_SHA_PREFIX):
                    blip = shape._element.blipFill.blip
                    blip.set(qn("r:embed"), rId)
                    split += 1
        print(f"split shared part on slide {AUDITOR_SLIDE}: {split} shape(s) -> auditor home")
        # the remaining shared part becomes the finance phone
        repl[shared_full] = FINANCE_IMG

    # --- swap part blobs ---------------------------------------------
    parts = {}
    for part in prs.part.package.iter_parts():
        if "image" in part.content_type:
            try:
                parts[sha1_of(part.blob)] = part
            except Exception:
                pass

    swapped = 0
    missing = []
    for sha, path in repl.items():
        if not os.path.exists(path):
            missing.append(path)
            continue
        part = parts.get(sha)
        if part is None:
            missing.append(f"part {sha[:8]} not found")
            continue
        with open(path, "rb") as fh:
            part._blob = fh.read()
        swapped += 1

    print(f"swapped {swapped} image parts")
    if missing:
        print("MISSING:")
        for m in missing:
            print("  ", m)

    prs.save(DECK)
    print("saved:", DECK)


if __name__ == "__main__":
    main()
