"""Render our robot meshes and illustrations through a single headless Edge session."""
import argparse
import base64
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path("img/robots")
OUT.mkdir(exist_ok=True)
MODELS = ('unitree-g1', 'unitree-go2', 'unitree-go1', 'so-arm101', 'unitree-r1', 'boston-dynamics-spot',
          'ecovacs-deebot-x8-pro-omni',
          'mammotion-luba-2-awd',
          'roborock-s8-pro-ultra', 'roborock-qrevo-curv-2-flow')
parser = argparse.ArgumentParser()
mode = parser.add_mutually_exclusive_group()
mode.add_argument("--illustrations-only", action="store_true",
                    help="Refresh SVG Open Graph previews without loading the 3D models.")
mode.add_argument("--r1-only", action="store_true", help="Render only the procedural R1 model.")
mode.add_argument("--robot", choices=MODELS, help="Render just this robot's card and social preview.")
parser.add_argument("--port", type=int, default=8777)
args = parser.parse_args()

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    )
    try:
        page = browser.new_page()
        if not args.illustrations_only:
            page.goto(f"http://127.0.0.1:{args.port}/forge/robot-poster.html")
            page.wait_for_function("typeof window.capture === 'function'")
            models = ("unitree-r1",) if args.r1_only else (args.robot,) if args.robot else MODELS
            for slug in models:
                for suffix, width, height in (("card", 640, 400), ("og", 1200, 630)):
                    png = page.evaluate("args => window.capture(...args)", [slug, width, height])
                    im = Image.open(BytesIO(base64.b64decode(png.split(",", 1)[1])))
                    assert len(im.getcolors(1000000)) > 100, slug
                    path = OUT / f"{slug}-{suffix}.webp"
                    im.save(path, quality=88, method=6)
                    print(path, im.size, path.stat().st_size)

        # Keep the full 640x400 art centered in the wider social image.
        page.set_viewport_size({"width": 1200, "height": 630})
        for slug in (() if args.r1_only or args.robot else ("segway-navimow-x3",)):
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
