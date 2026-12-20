"""Render our robot meshes and illustrations through a single headless Edge session."""
import argparse
import base64
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path("img/robots")
OUT.mkdir(exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument("--illustrations-only", action="store_true",
                    help="Refresh SVG Open Graph previews without loading the 3D models.")
args = parser.parse_args()

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    )
    try:
        page = browser.new_page()
        if not args.illustrations_only:
            page.goto("http://127.0.0.1:8777/forge/robot-poster.html")
            page.wait_for_function("typeof window.capture === 'function'")
            for slug in ("unitree-g1", "unitree-go2", "unitree-go1", "so-arm101"):
                for suffix, width, height in (("card", 640, 400), ("og", 1200, 630)):
                    png = page.evaluate("args => window.capture(...args)", [slug, width, height])
                    im = Image.open(BytesIO(base64.b64decode(png.split(",", 1)[1])))
                    assert len(im.getcolors(1000000)) > 100, slug
                    path = OUT / f"{slug}-{suffix}.webp"
                    im.save(path, quality=88, method=6)
                    print(path, im.size, path.stat().st_size)

        # Keep the full 640x400 art centered in the wider social image.
        page.set_viewport_size({"width": 1200, "height": 630})
        for slug in ("segway-navimow-x3", "roborock-qrevo-curv-2-flow", "unitree-r1"):
            svg = (OUT / f"{slug}-card.svg").read_text(encoding="utf-8")
            page.set_content(
                "<style>html,body{margin:0;height:100%;background:#0d0f14}"
                "svg{display:block;width:100%;height:100%}</style>" + svg
            )
            im = Image.open(BytesIO(page.screenshot())).convert("RGB")
            path = OUT / f"{slug}-og.webp"
            im.save(path, quality=88, method=6)
            print(path, im.size, path.stat().st_size)
    finally:
        browser.close()
