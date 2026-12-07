"""Regenerate phone-sized artwork with Pillow: python3 scripts/generate-gallery-previews.py.

Original assets remain untouched. Only keep previews at least 20% smaller than the existing
viewer image. A 1200-pixel longest edge supports high-density phone screens.
"""
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
items = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    "import { images } from './components/gallery.js'; console.log(JSON.stringify(images))",
], cwd=ROOT))

for item in items:
    source = ROOT / item['full'].lstrip('/')
    target = ROOT / 'images/gallery/mobile' / (source.stem + '.webp')
    # Small images already cost less than another display variant would justify.
    if source.stat().st_size < 100_000:
        continue
    with Image.open(source) as image:
        image = ImageOps.exif_transpose(image)
        image.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
        image.save(target, 'WEBP', quality=90, method=6, icc_profile=image.info.get('icc_profile', b''))
    if target.stat().st_size >= source.stat().st_size * 0.8:
        target.unlink()
    else:
        print(f'{item["title"]}: {source.stat().st_size:,} -> {target.stat().st_size:,} bytes')
