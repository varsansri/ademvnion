"""Build every photo-teardown page from teardowns.py.

For each robot this writes /inside/<slug>/index.html twice: into ../inside/
(what Cloudflare serves) and into public/ (so `npx vite build`, which empties
../inside, copies it back). It also rewrites the robot cards on /inside/ and
the whole sitemap.xml.

Run: python build_teardowns.py      then: python make_ai.py
"""
import html
import io
import json
import os

import spot_compare as pair_guide
import optimus_compare
from teardowns import GO2_KEYS, MODELS, TEARDOWNS
from collection import (COMPARISON, COUNT_NOTE, UNKNOWN, CHECKED, ILLUSTRATED,
                        robots, shared_index, shared_groups, part_anchor, part_title, comparison_parts)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
SITE = 'https://ademvnion.com'
UPDATED = '2026-12-22'
CSS = io.open(os.path.join(HERE, 'teardown.css'), encoding='utf-8').read()

STATUS = {
    'h': ('Read', 'var(--read)'),
    'm': ('Matched', 'var(--matched)'),
    'x': ('Ground blank', 'var(--hidden)'),
    'i': ('Inferred', 'var(--inferred)'),
    'n': ('Not visible', 'var(--unseen)'),
}
STATUS_HELP = {
    'h': 'The marking is legible.',
    'm': 'Other evidence identifies the part.',
    'x': 'The maker removed the marking.',
    'i': 'The evidence suggests a likely identity or role.',
    'n': 'The marking is hidden or too small to read.',
}

# Hand-built pages that are part of the library too.
STATIC_CARDS = [
    {'slug': 'unitree-go2', 'name': 'Unitree Go2', 'kind': 'Robot dog',
     'tag': 'Every part in 3D',
     'blurb': 'Rockchip RK3588S brain, Quectel 4G, Wi-Fi 6, UWB, twelve leg motors, and the chips Unitree ground blank.'},
    {'slug': 'so-arm101', 'name': 'SO-ARM101', 'kind': 'Robot arm',
     'tag': 'Open CAD · 18 parts',
     'blurb': 'The $146 3D-printed SO-101 arm used by Hugging Face LeRobot: six STS3215 servos, one driver board.'},
]
H2_CSS = io.open(os.path.join(HERE, 'h2.css'), encoding='utf8').read()

CARD_BLURB = {
    'unitree-h2': 'Compare H2, EDU and Plus. See the 182 cm humanoid beside G1.',
    'boston-dynamics-spot': 'The current base robot has five stereo camera pairs, 12 leg actuators and a swappable battery.',
    'roborock-s8-pro-ultra': 'Two Wi-Fi boards, one Realtek chip and a shield over the main processor.',
    'mammotion-luba-2-awd': 'Fibocom 4G, a PM303 survey antenna, two 24 V motors and two battery sizes in the 2024 series.',
    'ecovacs-deebot-x8-pro-omni': 'Rockchip RK3562, a round microphone board and a test battery that differs from the US Pro.',
    'unitree-r1': 'Rockchip RK3588S2 in the torso, RDK X5 in the head, Realtek Wi-Fi and optional Orin compute on EDU.',
    'segway-navimow-x3': 'Allwinner MR527, Quectel 4G for network RTK, a GD32 motor controller and a 276.5 Wh battery. Nothing hidden.',
    'roborock-qrevo-curv-2-flow': 'The 5,200 mAh battery, the LiDAR board and every signal on it, and the "Beryl Lite" main board.',
    'unitree-g1': 'The RK3588S brain the Go2 hides, readable here. Two sizes of joint driver, the IMU board, project 711.',
    'unitree-go1': 'NVIDIA Jetson modules, a Raspberry Pi CM4, stereo cameras, and the same 4G card as the Go2.',
}
e = html.escape


SHARED = shared_index()
ROWS = {r['slug']: r for r in robots()}


def price_fact(slug, *, wrap_date=False):
    row = ROWS[slug]
    sources = row.get('sources', {})
    source = next(iter(sources.values()), '')
    if slug == 'boston-dynamics-spot':
        return (f'<p class="price-fact">No <a href="{e(source)}">public price</a> today. '
                f'<a href="{e(sources["IEEE Spectrum"])}">IEEE Spectrum</a> reported '
                '<b>$74,500</b> for the Explorer kit in 2020.</p>')
    date = row.get('checked', CHECKED)
    if wrap_date:
        date = f'<time datetime="{date}">{date}</time>'
    link = f' · <a href="{e(source)}">Source</a>, checked {date}' if source and slug != 'so-arm101' and ('price_value' in row or row['price'] == 'Not public') else ''
    return f'<p class="price-fact"><b>Price</b> · {e(row["price"].replace("Price not", "Not"))}{link}</p>'


def head(t, extra_css=''):
    url = f"{SITE}/inside/{t['slug']}/"
    crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE + '/'},
        {'@type': 'ListItem', 'position': 2, 'name': 'Inside real robots', 'item': SITE + '/inside/'},
        {'@type': 'ListItem', 'position': 3, 'name': t['name'], 'item': url}]}
    faq = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in t['qa']]}
    ld = lambda o: '<script type="application/ld+json">' + json.dumps(o, ensure_ascii=False, separators=(',', ':')) + '</script>'
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<link rel="preload" href="/fonts/space-mono-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(t['title'])}</title>
<meta name="description" content="{e(t['description'])}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="#07080b">
<meta property="og:site_name" content="Ademvnion">
<meta property="og:type" content="article">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(t['og'])}">
<meta property="og:description" content="{e(t['description'])}">
<meta property="og:image" content="{SITE}/img/robots/{t['slug']}-og.webp">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{e(t.get('image_alt') or ROWS[t['slug']]['image_alt'])}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(t['og'])}">
<meta name="twitter:description" content="{e(t['description'])}">
<meta name="twitter:image" content="{SITE}/img/robots/{t['slug']}-og.webp">
{ld(crumbs)}
{ld(faq)}
<!-- Umami. Every page needs its own copy: static builds, no shared include. -->
<script defer src="https://cloud.umami.is/script.js" data-website-id="473ac96b-268f-4710-9840-e8f27f67fac9"></script>
<script defer src="/hb.js" data-site="ademvnion" data-host="https://hanubees.com"></script>
<link rel="icon" href="/img/favicon.ico" sizes="32x32">
<link rel="icon" type="image/png" href="/img/icon-48.png" sizes="48x48">
<link rel="icon" type="image/png" href="/img/icon-96.png" sizes="96x96">
<link rel="icon" type="image/png" href="/img/icon-192.png" sizes="192x192">
<link rel="icon" type="image/png" href="/img/icon-512.png" sizes="512x512">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<style>
{CSS}{extra_css}
</style>
</head>
'''


def viewer(t):
    """The 3D view (src/toon.ts, built to /3d/toon.js) and its settings."""
    m = MODELS.get(t['slug'])
    if not m:
        return ''
    status = {p['id']: p['status'] for p in t['parts']}
    pins = []
    for n, (part, name, text, at, body, box) in enumerate(m['pins'], 1):
        pin = {'n': n, 'part': part, 'name': name, 'text': text, 'status': status[part]}
        if at:
            pin['at'] = at
        if body:
            pin['body'] = body
        pins.append(pin)
    cfg = {'slug': t['slug'], 'kind': m['kind'], 'play': m['play'], 'view': m['view'], 'pins': pins}
    data = json.dumps(cfg, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    intro = m.get('intro', 'Each number is a part found in the teardown. X-ray fades the shell to show where the parts sit inside.')
    return (f'  <section class="viewer" id="toon-3d" aria-label="3D model of the {e(t["name"])} with its parts marked">\n'
            '    <div class="stage3d" id="toonstage">\n'
            '      <div class="load">Loading the 3D model…</div>\n      <div class="pins"></div>\n'
            '      <span class="hint">Drag to turn</span>\n'
            '      <div class="bar"><button type="button" data-act="xray" aria-pressed="false">X-ray</button>'
            f'<button type="button" data-act="play" aria-pressed="false">{e(m["play"])}</button>'
            '<button type="button" data-act="reset">Reset</button></div>\n'
            '    </div>\n    <div class="side3d">\n'
            f'      <div class="info" aria-live="polite"><p class="k">Tap a number</p><p>{e(intro)}</p></div>\n'
            '      <ol class="plist"></ol>\n    </div>\n  </section>\n'
            f'  <p class="fine">{m["credit"].format(slug=t["slug"])}</p>\n'
            f'  <script type="application/json" id="toon-data">{data}</script>\n'
            '  <script>\n'
            '  // Load the 3D only when it is about to be seen; the text never waits on it.\n'
            "  (function () {\n    var el = document.getElementById('toon-3d'), go = function () { import('/3d/toon.js') }\n"
            "    if (!('IntersectionObserver' in window)) return go()\n"
            "    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); go() } }, { rootMargin: '400px' })\n"
            '    io.observe(el)\n  })()\n  </script>\n\n')


def spec_overview(t):
    cells = ''.join(f'<div><dt>{e(label)}</dt><dd>{e(value)}</dd></div>' for label, value, _ in t['short'])
    if t.get('versions'):
        return (f'<section class="base-specs"><h2>Standard H2</h2><dl>{cells}</dl>'
                '<nav class="finder"><div><a href="#specifications">Compare versions ↓</a>'
                '<a href="#height">H2 beside G1 ↓</a></div></nav></section>')
    return (f'<section class="base-specs"><h2>Current base Spot</h2><dl>{cells}</dl>'
            '<nav class="finder"><div><a href="#parts-table">Parts table ↓</a>'
            f'<a href="/inside/#compare={t["slug"]},unitree-g1">Compare robots →</a></div></nav></section>')


def version_table(t):
    names = ('H2', 'H2 EDU', 'H2 Plus')
    columns = ''.join(f'<th scope="col">{name}</th>' for name in names)
    rows = ''.join(f'<tr><th scope="row">{e(label)}</th>'
                   + ''.join(f'<td><span aria-hidden="true">{name}</span>{e(value)}</td>'
                             for name, value in zip(names, values, strict=True))
                   + '</tr>' for label, *values in t['versions'])
    refs = ' · '.join(f'<a href="{e(t["sources"][key])}">{key}</a>' for key in
                      ('H2 and EDU', 'H2 Plus', 'Ordering', 'Plus orders', 'RobotLAB'))
    return (f'<h2 id="specifications">H2 vs H2 EDU vs H2 Plus</h2>'
            f'<p class="variants">{e(t["version_note"])}</p>'
            f'<p class="sub">{refs} · Checked <time>{t["updated"]}</time>. A dash means unverified.</p>'
            '<div class="tablewrap versions"><table aria-labelledby="specifications">'
            f'<thead><tr><th scope="col">Specification</th>{columns}</tr></thead><tbody>{rows}</tbody></table></div>'
            '<h2 id="height">Unitree H2 beside G1</h2>'
            '<p class="sub">The H2 stands 50 cm taller than the G1. Both robots are shown at the same scale with fixed hands.</p>'
            '<figure class="height-pair"><img src="/img/robots/unitree-h2-g1-scale.webp" width="1664" height="1456" '
            'loading="lazy" alt="Unitree H2 at 182 cm and G1 at 132 cm, standing on the same ground line.">'
            '<figcaption><b>H2 · 182 cm</b><a href="/inside/unitree-g1/">G1 · 132 cm →</a></figcaption></figure>'
            '<p class="fine">Standing heights from <a href="https://www.unitree.com/H2/">Unitree H2</a> and '
            '<a href="https://www.unitree.com/g1/">G1</a>. G1 model by Unitree via MuJoCo Menagerie · '
            '<a href="/3d/unitree-g1-license.txt">BSD 3-Clause licence</a></p>\n')


def spec_table(t):
    rows = ''.join(f'<tr><th scope="row">{e(label)}</th><td>{e(value)}</td><td>{e(note)}</td></tr>'
                   for label, value, note in t['short'] + t['specs'])
    refs = ' · '.join(f'<a href="{e(t["sources"][key])}">{name}</a>' for key, name in [
        ('Base specifications', 'Boston Dynamics specifications'), ('Cameras and joints', 'Stair dimensions'),
        ('Startup temperature', 'Startup temperature (PDF)'), ('Payload ports', 'Developer guide')])
    return (f'  <h2 id="specifications">Current base Spot specifications</h2>\n'
            f'  <p class="sub">{refs} · Checked <time>{t["updated"]}</time></p>\n'
            '  <div class="tablewrap specifications"><table aria-labelledby="specifications">'
            '<thead><tr><th scope="col">Specification</th><th scope="col">Value</th>'
            '<th scope="col">What it means</th></tr></thead>'
            f'<tbody>{rows}</tbody></table></div>\n\n')


def page(t):
    used = []
    for p in t['parts']:
        if p['status'] not in used:
            used.append(p['status'])
    for row in t['table']:
        if row[3] not in used:
            used.append(row[3])
    used = [s for s in 'hmxin' if s in used]
    labels = t.get('status_labels', STATUS)
    markers = {s: f'<i class="st {s}" aria-hidden="true"></i>{labels[s][0]}' for s in used}
    links = t.get('short_links')
    if t.get('sources'):
        overview = spec_overview(t)
    elif links:
        items = ''.join(f'<a href="#p-{links[label]}"><span>{e(label)}</span><b>{e(value)}</b>'
                        '<span aria-hidden="true">↓</span></a>' for label, value, _ in t['short'])
        overview = ('<nav class="finder" aria-labelledby="find-part"><div><h2 id="find-part">Find a part</h2>'
                    f'<a href="#parts-table">All {len(t["table"])} entries <span aria-hidden="true">↓</span></a>'
                    f'</div>{items}</nav>')
    else:
        legend = ''.join(f'<span>{markers[s]}</span>' for s in used)
        stats = ''.join(f'<div class="stat"><b>{e(b)}</b><span>{e(sp)}</span></div>' for b, sp in t['stats'])
        overview = f'<div><div class="stats">{stats}</div>\n      <div class="legend">{legend}</div></div>'

    note = (f'<p class="price-fact">{e(t["limits"])}</p>' if t.get('versions')
            else price_fact(t["slug"], wrap_date=True))
    out = [head(t, H2_CSS if t.get('versions') else ''), '<body class="teardown">\n<header class="top">\n'
           '  <a class="brand" href="/"><img class="mark" src="/img/logo-80.webp" width="26" height="26" alt="" decoding="async"> Adem <em>Inside</em></a>\n'
           '  <nav><a href="/inside/">All robots</a><a href="/app/">Forge</a></nav>\n</header>\n<main>\n',
           f'  <p class="crumbs"><a href="/">Home</a> / <a href="/inside/">Inside real robots</a> / <span>{e(t["name"])}</span></p>\n',
           '  <section class="hero">\n    <div>\n',
           '      <p class="eyebrow">Free 3D guide · Humanoid robot</p>' if t.get('versions') else
           '      <p class="eyebrow">Free 3D guide · Robot dog</p>' if t.get('sources') else
           '' if links else f'      <p class="eyebrow">Teardown · {e(t["kind"])}</p>\n',
           f'      <h1>{t["h1"]}</h1>\n'
           f'      <p class="lede">{t["lede"]}</p>\n',
           f'      <p class="variants">{e(t["variants"])}</p>\n' if links else '',
           f'      {note}\n'
           f'    </div>\n    {overview}\n  </section>\n\n',
           viewer(t)]

    if t.get('versions'):
        out.append(version_table(t))
    if not links and not t.get("sources"):
        short = ''.join(f'<div><span>{e(a)}</span><b>{e(b)}</b><small>{e(c)}</small></div>' for a, b, c in t['short'])
        out.append(f'  <h2>The short answer</h2>\n  <div class="short">{short}</div>\n\n')

    if t.get('boards'):
        cards = ''.join(f'<div><b>{e(n)}</b><span>{e(sub)}</span><p>{e(note)}</p></div>' for n, sub, note in t['boards'])
        out.append('  <h2>The boards</h2>\n')
        if links:
            out.append(f'  <div class="board-list">{cards}</div>\n\n')
        else:
            out.append('  <p class="sub">Board names as printed on the boards; sizes are approximate.</p>\n'
                       f'  <div class="boards">{cards}</div>\n\n')

    help_text = {k: v[1] for k, v in labels.items()} if 'status_labels' in t else STATUS_HELP
    guide = ''.join(f'<div><dt>{markers[s]}</dt><dd>{help_text[s]}</dd></div>' for s in used)
    heading = 'What we know about H2' if t.get('versions') else 'What we know about Spot' if t.get('sources') else 'Every part, and how sure we are'
    out.append(f'  <h2>{heading}</h2>\n'
               f'  <dl class="confidence-key">{guide}</dl>\n  <div class="parts">\n')
    previous = None
    for p in t['parts']:
        if t.get('status_labels') and previous != p['status']:
            out.append(f'  <h3 class="evidence-group">{markers[p["status"]]}</h3>\n')
            previous = p['status']
        body = ''.join(f'<p>{x}</p>' for x in p['paras'])
        if p.get('refs'):
            refs = ' · '.join(f'<a href="{e(t["sources"][key])}">{e(key)}</a>' for key in p['refs'])
            body += f'<p class="sources">{refs}</p>'
        if p.get('bullets'):
            body += '<ul>' + ''.join(f'<li>{b}</li>' for b in p['bullets']) + '</ul>'
        level = 'h4' if t.get('status_labels') else 'h3'
        out.append(f'  <article class="part" id="p-{p["id"]}">\n'
                   f'    <{level}>{e(p["title"])} <span class="conf {p["status"]}">{markers[p["status"]]}</span></{level}>\n'
                   f'    {body}\n  </article>\n')
    out.append('  </div>\n\n')

    if t.get('callout'):
        title, text = t['callout']
        out.append(f'  <h2>{e(title)}</h2>\n  <div class="callout"><div class="ico" aria-hidden="true"></div><p>{text}</p></div>\n\n')

    rows = ''.join(
        f'<tr{f" id={part_anchor(key)}" if key else ""}><th scope="row">{e(part)}</th>'
        f'<td><span aria-hidden="true">Identification</span>{e(printed)}</td>'
        f'<td><span aria-hidden="true">Role</span>{e(role)}</td><td>{markers[st]}</td></tr>'
        for part, printed, role, st, key in t['table'])
    caption = 'H2 parts by version' if t.get('versions') else 'Current base Spot parts' if t.get('sources') else 'All parts in one table'
    out.append(f'  <h2 id="parts-table">{caption}</h2>\n  <div class="tablewrap"><table aria-labelledby="parts-table">\n'
               '    <thead><tr><th scope="col">Part</th><th scope="col">Identification</th>'
               '<th scope="col">Role</th><th scope="col">Confidence</th></tr></thead>\n'
               f'    <tbody>{rows}</tbody>\n  </table></div>\n\n')

    if t.get('specs'):
        out.append(spec_table(t))

    same = []
    for part, printed, role, st, key in t['table']:
        others = [o for o in SHARED.get(key or '', []) if o[0] != t['slug']]
        if others:
            links = ', '.join(f'<a href="/inside/{s}/#{part_anchor(key)}">{e(n)}</a> ({e(lbl)})' for s, n, lbl in others)
            same.append(f'<li><b>{e(printed)}</b> — also inside {links}</li>')
    if same:
        out.append('  <h2>Same part, other robots</h2>\n'
                   '  <p class="sub">Parts on this page that we have also found inside other robots in the library.</p>\n'
                   f'  <ul class="same">{"".join(same)}</ul>\n\n')

    if t.get('repair'):
        cards = ''.join(f'<div><h3>{e(a)}</h3><p>{b}</p></div>' for a, b in t['repair'])
        out.append(f'  <h2>Replacing parts</h2>\n  <div class="repair">{cards}</div>\n\n')

    qs = ''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in t['qa'])
    out.append(f'  <section class="qa">\n    <h2>Questions</h2>\n    {qs}\n  </section>\n\n')

    if t['slug'] == pair_guide.SPOT['slug']:
        out.append(f'  <p style="margin-top:24px">{pair_guide.LINK}</p>\n')
    if t['slug'] == 'unitree-g1':
        out.append('  <p style="margin-top:24px"><a href="/inside/unitree-h2/#height">See G1 beside Unitree H2 at the same scale →</a></p>\n')
        out.append(f'  <p style="margin-top:24px">{optimus_compare.LINK}</p>\n')
    more = []
    for o in TEARDOWNS:
        if t['slug'] == 'boston-dynamics-spot' and o['slug'] == 'unitree-h2':
            continue  # Keep the reviewed Spot page unchanged.
        if o['slug'] != t['slug']:
            more.append((o['slug'], o['kind'], o['name'], CARD_BLURB.get(o['slug'], '')))
    for c in STATIC_CARDS:
        more.append((c['slug'], c['kind'], c['name'], c['blurb']))
    links = ''.join(f'<a href="/inside/{s}/"><span>{e(k)}</span><b>{e(n)}</b><small>{e(b)}</small></a>' for s, k, n, b in more)
    out.append(f'  <h2>More robots</h2>\n  <div class="more">{links}</div>\n\n')

    out.append(f'  <p class="fine" style="margin-top:40px">{e(t["fine"])}</p>\n'
               f'  <p class="fine">Plain-text version for AI tools: <a href="/ai/{t["slug"]}.md">/ai/{t["slug"]}.md</a> &middot; '
               '<a href="/ai/llms.txt">all references</a></p>\n</main>\n</body>\n</html>\n')
    return ''.join(out)


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    io.open(path, 'w', encoding='utf-8', newline='\n').write(text)


for t in TEARDOWNS:
    doc = page(t)
    for base in (os.path.join(ROOT, 'inside'), os.path.join(HERE, 'public')):
        write(os.path.join(base, t['slug'], 'index.html'), doc)
    print(f"inside/{t['slug']}/index.html  {len(doc) / 1024:.1f} KB")

with io.open(os.path.join(HERE, 'spot_compare.css'), encoding='utf8') as sheet:
    comparison_css = sheet.read()
with io.open(os.path.join(HERE, 'optimus_compare.css'), encoding='utf8') as sheet:
    scale_css = sheet.read()
for comparison, styles in [(pair_guide, comparison_css), (optimus_compare, comparison_css + scale_css)]:
    guide = head(comparison.PAGE, styles) + comparison.body()
    for base in (os.path.join(ROOT, 'inside'), os.path.join(HERE, 'public')):
        write(os.path.join(base, comparison.SLUG, 'index.html'), guide)
    print(f'inside/{comparison.SLUG}/index.html  {len(guide) / 1024:.1f} KB')

# The hand-built Go2 page gets the same "Same part" and "More robots" blocks,
# written between markers so its own 3D markup is never touched.
go2_same = []
for key, label in GO2_KEYS['keys'].items():
    others = [o for o in SHARED.get(key, []) if o[0] != GO2_KEYS['slug']]
    if others:
        links = ', '.join(f'<a href="/inside/{s}/#{part_anchor(key)}">{e(n)}</a> ({e(lbl)})' for s, n, lbl in others)
        go2_same.append(f'<li><b>{e(label)}</b> — also inside {links}</li>')
go2_more = [(t['slug'], t['kind'], t['name'], CARD_BLURB.get(t['slug'], '')) for t in TEARDOWNS]
go2_more += [(c['slug'], c['kind'], c['name'], c['blurb']) for c in STATIC_CARDS if c['slug'] != GO2_KEYS['slug']]
extra_css = CSS[CSS.index('/* ---- Teardown template additions'):]
go2_block = (f'<style>{extra_css}</style>\n  <p style="margin-top:24px">{pair_guide.LINK}</p>\n'
             + ('  <h2>Same part, other robots</h2>\n  <p class="sub">Parts in the Go2 that we have also found inside '
                f'other robots in the library.</p>\n  <ul class="same">{"".join(go2_same)}</ul>\n' if go2_same else '')
             + '  <h2>More robots</h2>\n  <div class="more">'
             + ''.join(f'<a href="/inside/{s}/"><span>{e(k)}</span><b>{e(n)}</b><small>{e(b)}</small></a>'
                       for s, k, n, b in go2_more) + '</div>\n')
p = os.path.join(ROOT, 'inside', 'unitree-go2', 'index.html')
s = io.open(p, encoding='utf-8').read()
a, b = '<!-- more:start -->', '<!-- more:end -->'
if a in s:
    s = s[:s.index(a) + len(a)] + '\n' + go2_block + s[s.index(b):]
    io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('  shared parts + more robots -> inside/unitree-go2/index.html')

# The hand-built Go2 HTML is its own source. Refresh maker facts and row
# anchors here so the generated collection can always link to the right part.
import re
go2_labels = {
    'xf-rk-core-board': 'Core board', 'rockchip-rk3588s': 'Processor',
    'quectel-eg25-g': '4G card',
    'qualcomm-mdm9207': 'Modem chip', 'nanya-nm1282kslaxal': 'Modem memory',
    'qorvo-77031-77033': 'Power amplifiers', 'realtek-rtl8852bu': 'Wi-Fi chip',
    'unitree-ys-pprf': 'Remote radio',
}
for key, label in go2_labels.items():
    s = re.sub(r'<tr(?: id="[^"]+")?><td>' + re.escape(label) + r'</td>',
               f'<tr id="{part_anchor(key)}"><td>{label}</td>', s)
s = s.replace('https://ademvnion.com/img/og.jpg', SITE + '/img/robots/unitree-go2-og.webp')
s = s.replace('Ademvnion — Human, enhanced', ROWS['unitree-go2']['image_alt'])
if '<!-- price:start -->' not in s:
    s = s.replace('</h1>', '</h1>\n      <!-- price:start --><!-- price:end -->', 1)
s = re.sub(r'<!-- price:start -->.*?<!-- price:end -->',
           '<!-- price:start -->' + price_fact('unitree-go2') + '<!-- price:end -->', s, flags=re.S)
write(p, s)

# The arm's checked-in HTML is also the Vite source, with a separate served copy.
for p in (os.path.join(HERE, 'so-arm101', 'index.html'), os.path.join(ROOT, 'inside', 'so-arm101', 'index.html')):
    s = io.open(p, encoding='utf-8').read()
    s = s.replace('https://ademvnion.com/img/og.jpg', SITE + '/img/robots/so-arm101-og.webp')
    s = s.replace('Ademvnion — Human, enhanced', ROWS['so-arm101']['image_alt'])
    if '<!-- price:start -->' not in s:
        s = s.replace('</h1>', '</h1>\n    <!-- price:start --><!-- price:end -->', 1)
    s = re.sub(r'<!-- price:start -->.*?<!-- price:end -->',
               '<!-- price:start -->' + price_fact('so-arm101') + '<!-- price:end -->', s, flags=re.S)
    write(p, s)

# The collection is generated from the same teardown records as the full pages.
rows = list(ROWS.values())
# Robots whose own page opens with a 3D model you can turn.
THREE_D = set(MODELS) | {'unitree-go2', 'so-arm101'}
cards = []
for i, r in enumerate(rows):
    url = f"/inside/{r['slug']}/"
    loading = 'eager' if i < 3 else 'lazy'
    muted = 'muted' if r['slug'] == 'roborock-qrevo-curv-2-flow' or r['brain'] in (UNKNOWN, 'Not public', 'Not readable') else ''
    price = ('Price · ' if r['price'] == 'Not public' else '') + e(r['price'])
    if r['slug'] == 'unitree-h2':
        price = price.replace(' before tax', '<small>Before tax').replace(', final price', ' · Final price') + '</small>'
    cards.append(f"""<a class="robot-card" data-type="{e(r['group'])}" href="{url}">
      <p class="robot-type"><i class="shape {e(r['group'])}" aria-hidden="true"></i>{e(r['kind'])}{'<b class="in3d">3D</b>' if r['slug'] in THREE_D else ''}</p>
      <img class="robot-image" src="{e(r['image'])}" alt="{e(r['image_alt'])}" width="640" height="400" loading="{loading}" decoding="async">
      <h3>{e(r['name'])}</h3>
      <p class="price">{price}</p>
      <dl><dt>Main computer</dt><dd class="{muted}">{e(r['brain'])}</dd></dl>
      <p class="key-parts">{e(r['parts'])}</p>
      <span class="teardown-link">{'Open the 3D model' if r['slug'] in THREE_D else 'Full teardown'} <span aria-hidden="true">&#8599;</span></span>
    </a>""")

sortable = {'price': 'price_value', 'weight': 'weight_value', 'count': 'count'}
headers = []
for key, label in COMPARISON:
    if key in sortable:
        headers.append(f'<th scope="col" aria-sort="none"><button type="button" data-sort="{key}">{e(label)} <span aria-hidden="true">&#8597;</span></button></th>')
    else:
        headers.append(f'<th scope="col">{e(label)}</th>')
table_rows = []
for r in rows:
    cells = ''.join(f'<td>{e(str(r[key]))}</td>' for key, label in COMPARISON[1:])
    attrs = ' '.join(f'data-{key}="{r.get(value, "")}"' for key, value in sortable.items())
    table_rows.append(f'<tr {attrs}><th scope="row"><a href="/inside/{r["slug"]}/">{e(r["name"])}</a></th>{cells}</tr>')
comparison = '<thead><tr>' + ''.join(headers) + '</tr></thead><tbody>' + ''.join(table_rows) + '</tbody>'

shared_parts = []
for key, appearances in shared_groups():
    links = ''.join(f'<li><a href="/inside/{slug}/#{part_anchor(key)}">{e(name)}</a><span>{e(label)}</span></li>'
                    for slug, name, label in appearances)
    title = part_title(key, appearances)
    count = len({slug for slug, _, _ in appearances})
    shared_parts.append(f'<article class="shared-part"><h3>{e(title)}</h3><p class="shared-count">In {count} robots</p><ul>{links}</ul></article>')

stats = f"<b>{len(rows)}</b> robots &middot; <b>{sum(r['count'] for r in rows)}</b> parts identified &middot; <b>{len(shared_parts)}</b> shared parts"
hero = ''.join(f'<img src="{r["image"]}" alt="{e(r["image_alt"])}" width="640" height="400" decoding="async">' for r in rows[:3])

compare_rows = [{**r, 'identified': comparison_parts(r)} for r in rows]
data = {'robots': compare_rows, 'fields': COMPARISON[1:]}
blob = '<script type="application/json" id="compare-data">' + json.dumps(data, ensure_ascii=False).replace('</', '<\\/') + '</script>'
default_a = next(r for r in compare_rows if r['slug'] == 'unitree-g1')
default_b = next(r for r in compare_rows if r['slug'] == 'unitree-go2')
def options(selected):
    return ''.join(f'<option value="{r["slug"]}"{" selected" if r == selected else ""}>{e(r["name"])}</option>' for r in compare_rows)

def part_list(title, values, empty_message=None):
    if not values and empty_message:
        return f'<div><h3>{e(title)}</h3><p class="empty">{e(empty_message)}</p></div>'
    return f'<div><h3>{e(title)}</h3><ul class="part-chips">' + (''.join(f'<li>{e(value)}</li>' for value in values) or '<li class="empty">None identified</li>') + '</ul></div>'

def compare_markup(a, b):
    common = a['identified'].keys() & b['identified'].keys()
    specs = ''.join(f'<div class="pair-row"><h3>{e(label)}</h3><p>{e(str(a[key]))}</p><p>{e(str(b[key]))}</p></div>' for key, label in COMPARISON[1:])
    shared = [a['identified'][key] for key in a['identified'] if key in common]
    only_a = [value for key, value in a['identified'].items() if key not in common]
    only_b = [value for key, value in b['identified'].items() if key not in common]
    return specs + '<div class="pair-shared">' + part_list('Parts they share', shared, 'No identified parts in common.') + '</div><div class="pair-only">' + part_list('Only in ' + a['name'], only_a) + part_list('Only in ' + b['name'], only_b) + '</div>'

pair = f"""<p>{pair_guide.LINK}</p><p>{optimus_compare.LINK}</p><div class="pair-controls">
<label>Left<select id="robot-a" disabled>{options(default_a)}</select></label>
<label>Right<select id="robot-b" disabled>{options(default_b)}</select></label>
</div><div id="pair-results" aria-live="polite">{compare_markup(default_a, default_b)}</div>{blob}"""

itemlist = {'@context': 'https://schema.org', '@type': 'ItemList',
            'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': r['name'],
                                 'url': f"{SITE}/inside/{r['slug']}/"} for i, r in enumerate(rows, 1)]}
schema = '<script type="application/ld+json">' + json.dumps(itemlist, ensure_ascii=False, separators=(',', ':')) + '</script>'

source = os.path.join(HERE, 'index.html')
doc = io.open(source, encoding='utf-8').read()
for marker, block in [('css', '<style>\n' + CSS + '\n</style>'), ('itemlist', schema), ('cards', '\n'.join(cards)),
                      ('comparison', comparison), ('count-note', COUNT_NOTE), ('shared', '\n'.join(shared_parts)), ('stats', stats), ('hero-images', hero), ('pair', pair), ('shared-heading', f'{len(shared_parts)} parts turn up in more than one robot')]:
    a, b = f'<!-- {marker}:start -->', f'<!-- {marker}:end -->'
    doc = doc[:doc.index(a) + len(a)] + '\n' + block + '\n' + doc[doc.index(b):]
for path in (source, os.path.join(ROOT, 'inside', 'index.html')):
    write(path, doc)
    print('  collection ->', path)

# sitemap.xml: the fixed pages plus every teardown.
FIXED = [('/', '2026-09-22', 'weekly', '1.0'), ('/app/', '2026-09-22', 'weekly', '0.9'),
         ('/arduino-simulator/', '2026-12-14', 'weekly', '0.9'),
         ('/inside/', '2026-12-29', 'weekly', '0.8'), ('/inside/unitree-go2/', pair_guide.DATE, 'monthly', '0.8'),
         (f'/inside/{pair_guide.SLUG}/', pair_guide.DATE, 'monthly', '0.8'),
         (f'/inside/{optimus_compare.SLUG}/', optimus_compare.DATE, 'monthly', '0.8'),
         ('/inside/so-arm101/', UPDATED, 'monthly', '0.7')]
# The Arduino guides live in circuit-src/guides.py; keep them in the sitemap too.
import sys as _sys  # noqa: E402
_sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'circuit-src'))
from guides import GUIDES as _GUIDES  # noqa: E402
FIXED += [(f"/arduino-simulator/{g['slug']}/", '2026-12-14', 'monthly', '0.7') for g in _GUIDES]
# Pictures Google may show for a page in image search: path -> (image, caption).
IMAGES = {'/arduino-simulator/': ('/img/circuit-app.webp', 'Adem Circuit, a free online Arduino simulator, running a sketch')}
for _g in _GUIDES:
    if os.path.exists(os.path.join(ROOT, 'img', 'guides', _g['slug'] + '.webp')):
        IMAGES[f"/arduino-simulator/{_g['slug']}/"] = (f"/img/guides/{_g['slug']}.webp", f"{_g['short']} wired to an Arduino Uno, running in the simulator")
for comparison in (pair_guide, optimus_compare):
    IMAGES[f'/inside/{comparison.SLUG}/'] = (f'/img/robots/{comparison.SLUG}-og.webp', comparison.PAGE['image_alt'])
urls = FIXED + [(f"/inside/{t['slug']}/", max(UPDATED, t.get('updated', UPDATED)), 'monthly', '0.8') for t in TEARDOWNS]
sm = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<!-- Written by inside-src/build_teardowns.py. Add hand-built pages to FIXED there. -->',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
for loc, mod, freq, pri in urls:
    sm += ['  <url>', f'    <loc>{SITE}{loc}</loc>', f'    <lastmod>{mod}</lastmod>',
           f'    <changefreq>{freq}</changefreq>', f'    <priority>{pri}</priority>']
    if loc in IMAGES:
        sm += ['    <image:image>', f'      <image:loc>{SITE}{IMAGES[loc][0]}</image:loc>', '    </image:image>']
    sm.append('  </url>')
sm.append('</urlset>')
write(os.path.join(ROOT, 'sitemap.xml'), '\n'.join(sm) + '\n')
print(f'sitemap.xml  {len(urls)} URLs')
