"""Render the checked-in robot meshes through Edge's software WebGL renderer."""
import base64
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path("img/robots")
OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
                                args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page()
    page.goto("http://127.0.0.1:8777/forge/robot-poster.html")
    page.wait_for_function("typeof window.capture === 'function'")
    for slug in ("unitree-g1", "unitree-go2", "unitree-go1", "so-arm101"):
        for suffix, width, height in (("card",640,400),("og",1200,630)):
            png = page.evaluate("args => window.capture(...args)", [slug,width,height])
            im = Image.open(BytesIO(base64.b64decode(png.split(",",1)[1])))
            assert len(im.getcolors(1000000)) > 100, slug
            path = OUT / f"{slug}-{suffix}.webp"
            im.save(path, quality=88, method=6)
            print(path, im.size, path.stat().st_size)
    browser.close()
