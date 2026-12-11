"""Encode a directory of PNG frames as a looping GIF with an exact palette.

Usage (gif.mjs calls it for you):
    uv run -q --no-project --with numpy --with pillow python makegif.py <framedir> <out.gif> <fps> <hold_s>

Why not plain Pillow: `Image.quantize(palette=...)` and RGB-to-P conversion
use a reduced-precision colour cache, so near greys collapse. A card fill of
247 mapped to 244 while the anti-aliased text halo stayed 248, which showed
as pale boxes behind every label. Seeding the palette with exact colours does
not fix that; mapping each pixel to its nearest palette entry in numpy does.
"""

import glob
import sys

import numpy as np
from PIL import Image

framedir, out, fps, hold = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
frames = [np.asarray(Image.open(f).convert("RGB")) for f in sorted(glob.glob(f"{framedir}/*.png"))]
if not frames:
    sys.exit(f"no PNG frames in {framedir}")


def pack(a: np.ndarray) -> np.ndarray:
    return (a[..., 0].astype(np.int32) << 16) | (a[..., 1].astype(np.int32) << 8) | a[..., 2]


def unpack(v: np.ndarray) -> np.ndarray:
    return np.stack([v >> 16, (v >> 8) & 255, v & 255], 1)


# One palette for the whole film, built from ~16 sample frames plus the last.
sheet = np.concatenate(frames[:: max(1, len(frames) // 16)] + [frames[-1]])
# The 96 most common exact colours keep flat fills (page, cards, borders)
# distinct; 160 median-cut colours cover gradients and anti-aliasing.
vals, counts = np.unique(pack(sheet), return_counts=True)
common = unpack(vals[np.argsort(-counts)[:96]])
mc = Image.fromarray(sheet).quantize(colors=160, method=Image.Quantize.MEDIANCUT)
mc = np.array(mc.getpalette()[: 3 * 160]).reshape(-1, 3)
pal = np.unique(np.concatenate([common, mc]), axis=0)[:256].astype(np.int32)
flat = [int(v) for v in pal.ravel()] + [0] * 3 * (256 - len(pal))

out_frames = []
for f in frames:
    # Map each distinct colour once, then scatter back to pixels.
    u, inv = np.unique(pack(f), return_inverse=True)
    idx = ((unpack(u)[:, None, :] - pal[None, :, :]) ** 2).sum(2).argmin(1).astype(np.uint8)
    im = Image.fromarray(idx[inv].reshape(f.shape[:2]), "P")
    im.putpalette(flat)
    out_frames.append(im)

durations = [round(1000 / fps)] * len(out_frames)
durations[-1] += int(hold * 1000)
# Pillow merges identical consecutive frames, so the GIF can hold fewer frames
# than the directory; seek within n_frames when checking it.
out_frames[0].save(
    out, save_all=True, append_images=out_frames[1:], duration=durations, loop=0, optimize=True, disposal=1
)
print(out, len(out_frames), "frames")
