"""Render our robot meshes and illustrations through a single headless Edge session."""
import argparse
import base64
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path("img/robots")
OUT.mkdir(exist_ok=True)
MODELS = ('unitree-h2', 'unitree-g1', 'unitree-go2', 'unitree-go1', 'so-arm101', 'unitree-r1', 'boston-dynamics-spot',
          'ecovacs-deebot-x8-pro-omni',
          'mammotion-luba-2-awd',
          'roborock-s8-pro-ultra', 'roborock-qrevo-curv-2-flow')
parser = argparse.ArgumentParser()
mode = parser.add_mutually_exclusive_group()
mode.add_argument("--illustrations-only", action="store_true",
                    help="Refresh SVG Open Graph previews without loading the 3D models.")
mode.add_argument("--r1-only", action="store_true", help="Render only the procedural R1 model.")
mode.add_argument("--robot", choices=MODELS, help="Render just this robot's card and social preview.")
mode.add_argument("--scale-pair", action="store_true", help="Only render the Spot and Go2 comparison.")
mode.add_argument("--optimus", action="store_true", help="Only render G1 scale views and the concept height comparison.")
parser.add_argument("--port", type=int, default=8777)
args = parser.parse_args()

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    )
    try:
        page = browser.new_page()
        if args.optimus:
            page.goto(f"http://127.0.0.1:{args.port}/forge/robot-poster.html")
            page.wait_for_function("typeof window.capture === 'function'")
            for name, view in (("side", [.24, -1, 0]), ("front", [1, 0, 0]), ("rear", [-1, 0, 0])):
                data = page.evaluate("args => window.capture(...args)", ["unitree-g1", None, 1056, view])
                im = Image.open(BytesIO(base64.b64decode(data.split(",")[1])))
                assert im.height == 1056 and im.getchannel("A").getbbox() == (0, 0, *im.size)
                path = OUT / f"unitree-g1-scale-{name}.webp"
                im.save(path, quality=93, method=6)
                print(path, im.size, path.stat().st_size)
            data = page.evaluate("() => window.heightPreview()")
            preview = Image.open(BytesIO(base64.b64decode(data.split(",")[1]))).convert("RGB")
            preview.save(OUT / "tesla-optimus-vs-unitree-g1-og.webp", lossless=True, method=6)
        elif args.scale_pair:
            page.goto(f"http://127.0.0.1:{args.port}/forge/robot-poster.html")
            page.wait_for_function("typeof window.capture === 'function'")
            # Keep the camera level. A little yaw separates the far feet.
            for slug, length, width, height in (("boston-dynamics-spot", 1100, 500, 610),
                                                 ("unitree-go2", 700, 310, 400)):
                for name, view in (("side", [.24, -1, 0]), ("front", [1, 0, 0]), ("rear", [-1, 0, 0])):
                    size = length if name == "side" else width
                    data = page.evaluate("args => window.capture(...args)", [slug, size, height, view])
                    im = Image.open(BytesIO(base64.b64decode(data.split(",")[1])))
                    assert im.getbbox() == (0, 0, size, height)
                    path = OUT / f"{slug}-{name}.webp"
                    im.save(path, quality=93, method=6)
                    print(path, im.size, path.stat().st_size)
            # Social preview on the same baseline with a common px/mm scale.
            preview = Image.new("RGB", (1200, 630), "#0d0f14")
            for slug, x in (("boston-dynamics-spot", 60), ("unitree-go2", 754)):
                im = Image.open(OUT / f"{slug}-side.webp").convert("RGBA")
                im = im.resize(tuple(round(v*.55) for v in im.size), Image.Resampling.LANCZOS)
                preview.paste(im, (x, 494-im.height), im)
            preview.save(OUT / "boston-dynamics-spot-vs-unitree-go2-og.webp", quality=92)
        elif not args.illustrations_only:
            page.goto(f"http://127.0.0.1:{args.port}/forge/robot-poster.html")
            page.wait_for_function("typeof window.capture === 'function'")
            models = ("unitree-r1",) if args.r1_only else (args.robot,) if args.robot else MODELS
            for slug in models:
                if slug == "unitree-h2":
                    # Same orthographic front projection as the G1, at 8 pixels per cm.
                    data = page.evaluate("args => window.capture(...args)", [slug, None, 1456, [1, 0, 0]])
                    h2 = Image.open(BytesIO(base64.b64decode(data.split(",")[1]))).convert("RGBA")
                    g1 = Image.open(OUT / "unitree-g1-scale-front.webp").convert("RGBA")
                    pair = Image.new("RGBA", (1664, 1456))
                    for model, x, height in ((h2, 416, 1456), (g1, 1248, 1056)):
                        assert model.height == height and model.width < 832
                        assert model.getchannel("A").getbbox() == (0, 0, *model.size)
                        pair.alpha_composite(model, (x - model.width // 2, pair.height - height))
                    pair.save(OUT / "unitree-h2-g1-scale.webp", quality=93, method=6)
                    print("H2 / G1 projected heights", h2.height, g1.height, h2.height / g1.height)
                for suffix, width, height in (("card", 640, 400), ("og", 1200, 630)):
                    png = page.evaluate("args => window.capture(...args)", [slug, width, height])
                    im = Image.open(BytesIO(base64.b64decode(png.split(",", 1)[1])))
                    assert len(im.getcolors(1000000)) > 100, slug
                    path = OUT / f"{slug}-{suffix}.webp"
                    im.save(path, quality=88, method=6)
                    print(path, im.size, path.stat().st_size)

        # Keep the full 640x400 art centered in the wider social image.
        page.set_viewport_size({"width": 1200, "height": 630})
        for slug in (() if args.r1_only or args.robot or args.scale_pair or args.optimus else ("segway-navimow-x3",)):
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
