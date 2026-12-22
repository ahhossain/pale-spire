#!/usr/bin/env python3
"""Bundle modular Pale Spire source + WebP assets into pale_spire_standalone.html."""
import base64
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "pale_spire_standalone.html")
ASSETS = [
    "bram", "lyra", "sola", "hound", "cantor", "warden",
    "sovereign", "broker", "arena", "p_bram", "p_lyra", "p_sola",
]

with open(os.path.join(ROOT, "index.html"), "r", encoding="utf-8") as f:
    html = f.read()
with open(os.path.join(ROOT, "styles.css"), "r", encoding="utf-8") as f:
    css = f.read()
with open(os.path.join(ROOT, "icons.js"), "r", encoding="utf-8") as f:
    icons_js = f.read()
with open(os.path.join(ROOT, "data.js"), "r", encoding="utf-8") as f:
    data_js = f.read()
with open(os.path.join(ROOT, "game.js"), "r", encoding="utf-8") as f:
    game_js = f.read()

inline = {}
for key in ASSETS:
    p = os.path.join(ROOT, "assets", "sprites", f"{key}.webp")
    with open(p, "rb") as imgf:
        inline[key] = "data:image/webp;base64," + base64.b64encode(imgf.read()).decode("ascii")

assets_script = f"<script>window.INLINE_ASSETS = {json.dumps(inline)};</script>"
html = html.replace('<link rel="stylesheet" href="./styles.css" />', f"<style>\n{css}\n</style>")
html = html.replace('<script src="./icons.js"></script>', f"{assets_script}\n<script>\n{icons_js}\n</script>")
html = html.replace('<script src="./data.js"></script>', f"<script>\n{data_js}\n</script>")
html = html.replace('<script src="./game.js"></script>', f"<script>\n{game_js}\n</script>")

with open(OUT, "w", encoding="utf-8") as f:
    f.write(html)
print(f"Built {OUT} ({os.path.getsize(OUT)/1024:.1f} KB)")
