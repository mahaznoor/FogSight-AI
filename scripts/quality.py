"""Prepare the ten evaluation pairs as local RGBA buffers for the Edge worker test."""
import sys
from zipfile import ZipFile
from PIL import Image

nh = "--nh" in sys.argv
prefix = "NH-HAZE/" if nh else ""
with ZipFile("artifacts/nh.zip" if nh else "artifacts/dense.zip") as archive, open(
    "artifacts/nh-pairs.bin" if nh else "artifacts/pairs.bin", "wb"
) as dest:
    for i in (range(1,51,5) if nh else range(46,56)):
        for kind in ("hazy", "GT"):
            with archive.open((prefix if nh else kind+"/") + f"{i:02}_{kind}.png") as f:
                dest.write(Image.open(f).convert("RGB").resize((640,360)).convert("RGBA").tobytes())
