"""Remove only the white background from the founder photo.

Usage: python scripts/cutout-founder.py [input.jpg] [output.png]
Default: public/founder-original.jpg -> public/founder.png
Flood-fills near-white pixels connected to the image border. The subject's
pixels are not changed and the image is not resized or retouched.
"""
import sys
from collections import deque

import numpy as np
from PIL import Image

src = sys.argv[1] if len(sys.argv) > 1 else "public/founder-original.jpg"
dst = sys.argv[2] if len(sys.argv) > 2 else "public/founder.png"

img = Image.open(src).convert("RGBA")
arr = np.array(img)
h, w = arr.shape[:2]
rgb = arr[:, :, :3].astype(np.int16)

# Near-white: all channels high and low saturation.
near_white = (rgb.min(axis=2) >= 235) & ((rgb.max(axis=2) - rgb.min(axis=2)) <= 18)

visited = np.zeros((h, w), dtype=bool)
q = deque()
for x in range(w):
    for y in (0, h - 1):
        if near_white[y, x] and not visited[y, x]:
            visited[y, x] = True
            q.append((y, x))
for y in range(h):
    for x in (0, w - 1):
        if near_white[y, x] and not visited[y, x]:
            visited[y, x] = True
            q.append((y, x))

while q:
    y, x = q.popleft()
    for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
        if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and near_white[ny, nx]:
            visited[ny, nx] = True
            q.append((ny, nx))

arr[visited, 3] = 0
Image.fromarray(arr, "RGBA").save(dst)
print(f"Saved {dst} ({w}x{h}), removed background pixels: {int(visited.sum())}")
