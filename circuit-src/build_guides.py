"""Build the Arduino guide pages from guides.py.

python build_guides.py
Writes ../arduino-simulator/<slug>/index.html for every guide, the shared
../arduino-simulator/guide.css, the guide list on the landing page (between
<!-- guides:start --> and <!-- guides:end -->), and guides.json (slug, title,
link) for the screenshot script and the test.

Then run ../inside-src/make_ai.py (AI twins) and ../inside-src/build_teardowns.py
is NOT needed: the sitemap entries are added here.
"""
import base64
import html
import io
import json
import os
import re
import zlib

from guides import GUIDES, SITE

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
OUT = os.path.join(ROOT, 'arduino-simulator')
UPDATED = '2026-12-14'


def date_words(iso):
    y, m, d = iso.split('-')
    months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    return f'{int(d)} {months[int(m) - 1]} {y}'


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    io.open(path, 'w', encoding='utf-8', newline='\n').write(text)


def share_hash(g):
    """The same #p= link the simulator's Share button makes: JSON, raw deflate, base64url.
    The site never shows the letters f-c-c (see memory: no FCC mentions), so if the encoding
    happens to contain them, add a trailing newline to the code and encode again."""
    code = g['code']
    for _ in range(20):
        data = json.dumps({'v': 1, 'title': g['h1'], 'circuit': g['circuit'], 'code': code},
                          separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        c = zlib.compressobj(9, zlib.DEFLATED, -15)
        link = '#p=' + base64.urlsafe_b64encode(c.compress(data) + c.flush()).decode('ascii').rstrip('=')
        if 'fcc' not in link.lower():
            return link
        code += '\n'
    raise SystemExit(f"could not encode {g['slug']} without f-c-c")


def esc(s):
    return html.escape(s, quote=True)


def strip_tags(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s))


HEAD = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<link rel="preload" href="/fonts/space-mono-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Umami + Pulse. Every page needs its own copy: separate static pages, no shared include. -->
<script defer src="https://cloud.umami.is/script.js" data-website-id="473ac96b-268f-4710-9840-e8f27f67fac9"></script>
<script defer src="/hb.js" data-site="ademvnion" data-host="https://hanubees.com"></script>
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{url}">
<meta property="og:type" content="article">
<meta property="og:image" content="{image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{description}">
<meta name="twitter:image" content="{image}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="48x48" href="/img/icon-48.png">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<link rel="stylesheet" href="/arduino-simulator/guide.css">
{ld}
</head>
<body>

<header>
  <nav class="wrap">
    <a class="logo" href="/"><img src="/img/logo-80.webp" width="30" height="30" alt=""><span>Adem<em>vnion</em></span></a>
    <div class="links">
      <a class="hide-s" href="/arduino-simulator/">Arduino simulator</a>
      <a class="hide-s" href="/arduino-simulator/#guides">Guides</a>
      <a class="navcta" href="/circuit/">Open the simulator →</a>
    </div>
  </nav>
</header>
'''

FOOT = '''
<footer>
  <div class="wrap">
    <span>© 2026 Adem. Adem Circuit is free to use.</span>
    <span><a href="/arduino-simulator/">Arduino simulator</a> &middot; <a href="/app/">Robot design software</a> &middot; <a href="/circuit/licenses.txt">Open-source credits</a></span>
  </div>
</footer>

</body>
</html>
'''

CSS = '''/* Arduino guide pages. One sheet: no borders or divider lines except buttons;
   grouping comes from space and a faint lift in tone. Built by circuit-src/build_guides.py. */
:root{--bg:#07080b;--fg:#f4f5f7;--muted:#9aa3b2;--dim:#7f8899;--accent:#7dd3fc;
  --lift:rgba(255,255,255,.028);--lift2:rgba(255,255,255,.05);
  --max:1080px;--gutter:clamp(16px,5vw,48px);--ease:cubic-bezier(.23,1,.32,1)}
@font-face{font-family:"Space Mono";font-weight:400;font-display:swap;src:url(/fonts/space-mono-400.woff2) format("woff2")}
@font-face{font-family:"Space Mono";font-weight:700;font-display:swap;src:url(/fonts/space-mono-700.woff2) format("woff2")}
@font-face{font-family:"Space Grotesk";font-weight:300 700;font-display:swap;src:url(/fonts/space-grotesk.woff2) format("woff2")}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--fg);font:17px/1.65 "Space Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:inherit;text-decoration:none}
p a,li a,td a{color:var(--accent)}
p a:hover,li a:hover{color:var(--fg)}
.wrap{max-width:var(--max);margin:0 auto;padding:0 var(--gutter)}
.narrow{max-width:760px}
h1,h2,h3,.eyebrow,.btn,.logo,.qa summary,nav .links,.crumbs{font-family:"Space Mono",ui-monospace,Menlo,Consolas,monospace}
h1,h2{font-weight:700;letter-spacing:-.045em}
h1{font-size:clamp(28px,5vw,52px);line-height:1.08;max-width:22ch}
h2{font-size:clamp(22px,3vw,30px);line-height:1.15;margin-bottom:16px}
h3{font-weight:700;letter-spacing:-.02em;font-size:16px;line-height:1.3}
code{font-family:"Space Mono",ui-monospace,Menlo,Consolas,monospace;font-size:.88em;background:var(--lift2);padding:1px 5px;border-radius:5px}

header{position:sticky;top:0;z-index:10;backdrop-filter:blur(12px);background:rgba(7,8,11,.75)}
nav{display:flex;align-items:center;justify-content:space-between;height:60px;gap:16px}
.logo{display:flex;align-items:center;gap:10px;font-weight:700;letter-spacing:.06em;font-size:13px;text-transform:uppercase}
.logo img{width:30px;height:30px;display:block}
.logo em{color:var(--muted);font-style:normal}
nav .links{display:flex;align-items:center;gap:22px;font-size:13px;color:var(--muted)}
nav .links a{transition:color 120ms var(--ease)}
nav .links a:hover{color:var(--fg)}
nav .links .navcta{color:var(--fg);border:1px solid #2a2f3a;border-radius:999px;padding:5px 12px}
@media(max-width:700px){nav .links .hide-s{display:none}}

.crumbs{font-size:13px;color:var(--dim);padding-top:28px;display:flex;gap:8px;flex-wrap:wrap}
.crumbs a:hover{color:var(--fg)}
.top{padding-top:18px}
.lede{color:var(--muted);font-size:clamp(17px,2vw,19px);max-width:60ch;margin-top:18px}
.cta{display:flex;gap:12px;flex-wrap:wrap;margin-top:26px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:12px;font-weight:700;font-size:14px;border:1px solid #2a2f3a;transition:background-color 160ms var(--ease),border-color 160ms var(--ease),transform 160ms var(--ease)}
.btn.primary{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.btn.primary:hover{background:#fff}
.btn.ghost:hover{border-color:var(--muted)}
.btn:active{transform:scale(.97)}
.free{color:var(--dim);font-size:14px;margin-top:12px}
.toc{display:flex;flex-wrap:wrap;gap:8px;margin-top:28px;height:auto;justify-content:flex-start;align-items:flex-start}
.toc a{font-size:14px;padding:6px 12px;border-radius:999px;background:var(--lift);color:var(--muted);transition:background-color 160ms var(--ease),color 160ms var(--ease)}
.toc a:hover{background:var(--lift2);color:var(--fg)}
section[id]{scroll-margin-top:76px}

.shot{display:block;margin-top:32px;border-radius:16px;overflow:hidden;background:#0d0f14;transition:transform 160ms var(--ease)}
.shot img{display:block;width:100%;height:auto}
.shot:active{transform:scale(.99)}
.shotcap{color:var(--dim);font-size:14px;margin-top:10px}

section{padding-top:clamp(44px,6vw,72px)}
.list{list-style:none;display:flex;flex-direction:column;gap:12px}
.list li{padding-left:22px;position:relative;color:var(--muted)}
.list li strong{color:var(--fg);font-weight:500}
.list li::before{content:"";position:absolute;left:0;top:.62em;width:8px;height:8px;background:var(--fg)}
.list.hollow li::before{background:none;box-shadow:inset 0 0 0 1.5px var(--muted);border-radius:50%}
.list.diamond li::before{width:7px;height:7px;transform:rotate(45deg);background:var(--accent)}
.parts{display:flex;flex-wrap:wrap;gap:8px}
.parts span{font-size:14px;padding:6px 12px;border-radius:999px;background:var(--lift2)}

table{width:100%;border-collapse:separate;border-spacing:0 6px;font-size:15px}
th{font-family:"Space Mono",monospace;font-size:13px;letter-spacing:.06em;color:var(--dim);text-align:left;font-weight:400;padding:0 14px}
td{background:var(--lift);padding:10px 14px;color:var(--muted);vertical-align:top}
td:first-child{border-radius:10px 0 0 10px;color:var(--fg)}
td:last-child{border-radius:0 10px 10px 0}
td.pin{font-family:"Space Mono",monospace;color:var(--fg);white-space:nowrap}
@media(max-width:560px){td.why,th.why{display:none}td.pin{border-radius:0 10px 10px 0}}

pre{background:#0d0f14;border-radius:14px;padding:18px 20px;overflow-x:auto;font:13.5px/1.6 "Space Mono",ui-monospace,Menlo,Consolas,monospace;color:#dfe3ea;tab-size:2}
pre .c{color:#8b93a3;font-style:italic}
.codebar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;flex-wrap:wrap}
.copy{font-family:"Space Mono",monospace;font-size:13px;color:var(--muted);background:none;border:1px solid #2a2f3a;border-radius:8px;padding:5px 10px;cursor:pointer;transition:color 120ms var(--ease),transform 120ms var(--ease)}
.copy:hover{color:var(--fg)}
.copy:active{transform:scale(.97)}

.qa details{padding:14px 18px;border-radius:14px;margin:0 -18px;transition:background-color .2s}
.qa details:hover,.qa details[open]{background:rgba(255,255,255,.03)}
.qa summary{cursor:pointer;font-weight:700;font-size:15px;list-style:none}
.qa summary::-webkit-details-marker{display:none}
.qa details p{color:var(--muted);margin-top:10px;max-width:70ch}
.qanote{color:var(--dim);font-size:14px;margin-top:16px}
.qanote a{color:var(--accent)}

.more{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.more a{padding:14px 16px;border-radius:12px;background:var(--lift);font-size:15px;transition:background-color 160ms var(--ease)}
.more a:hover{background:var(--lift2)}
.end{padding-bottom:clamp(48px,7vw,88px)}
footer{padding:28px 0 40px;color:var(--dim);font-size:14px}
footer .wrap{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}
footer a{color:var(--muted)}
footer a:hover{color:var(--fg)}
@media (hover:none){.btn.primary:hover{background:var(--fg)}.more a:hover,.toc a:hover{background:var(--lift)}.toc a:hover{color:var(--muted)}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}.btn:active,.copy:active,.shot:active{transform:none}}
'''

COPY_JS = '''<script>
document.querySelectorAll('.copy').forEach(function (b) {
  b.addEventListener('click', function () {
    var code = document.getElementById(b.dataset.for).innerText;
    navigator.clipboard.writeText(code).then(function () {
      b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy code'; }, 1500);
    });
  });
});
</script>'''


def code_html(code):
    """Escape the sketch and dim the comments: one tone, no colour coding."""
    out = []
    for line in code.rstrip('\n').split('\n'):
        i = line.find('//')
        if i >= 0 and line[:i].count('"') % 2 == 0:
            out.append(esc(line[:i]) + '<span class="c">' + esc(line[i:]) + '</span>')
        else:
            out.append(esc(line))
    return '\n'.join(out)


PUBLISHED = '2026-12-14'


def how_to(g, link, image):
    """The page as steps: wire each connection, load the code, run it. Read by search engines and AI tools."""
    steps = [{'@type': 'HowToStep', 'name': f'Connect {a}', 'text': f'Connect {a} to {p or "the next part"}' + (f' ({w}).' if w else '.')}
             for a, p, w in g['wiring']]
    steps += [{'@type': 'HowToStep', 'name': 'Add the code', 'url': g['url'] + '#code',
               'text': 'Copy the sketch on this page into the Arduino IDE, or open it in the free Adem Circuit simulator.'},
              {'@type': 'HowToStep', 'name': 'Run it', 'url': SITE + link,
               'text': 'Upload it to the board, or press Run in the simulator, and watch the Serial Monitor.'}]
    return {'@context': 'https://schema.org', '@type': 'HowTo', 'name': f"How to use a {g['short']} with an Arduino",
            'description': g['description'], 'image': image,
            'supply': [{'@type': 'HowToSupply', 'name': x} for x in g['parts']],
            'tool': [{'@type': 'HowToTool', 'name': 'Adem Circuit, a free online Arduino simulator (optional)'}],
            'step': steps}


SECTIONS = [('need', 'What you need'), ('wiring', 'Wiring'), ('code', 'The code'), ('how', 'How it works'),
            ('try', 'Try this next'), ('problems', 'If it does not work'), ('questions', 'Questions')]


def page(g, link):
    url = g['url']
    shot_rel = f"/img/guides/{g['slug']}.webp"
    has_shot = os.path.exists(os.path.join(ROOT, shot_rel.lstrip('/')))
    image = SITE + (shot_rel if has_shot else '/img/og-circuit.jpg')
    ld = [
        {'@context': 'https://schema.org', '@type': 'TechArticle', 'headline': g['h1'], 'description': g['description'],
         'url': url, 'image': image, 'dateModified': UPDATED, 'inLanguage': 'en',
         'author': {'@type': 'Organization', 'name': 'Adem', 'url': SITE + '/'},
         'publisher': {'@type': 'Organization', 'name': 'Adem', 'url': SITE + '/', 'logo': {'@type': 'ImageObject', 'url': SITE + '/img/logo.png'}},
         'about': 'Arduino', 'isAccessibleForFree': True,
         'datePublished': PUBLISHED, 'mainEntityOfPage': url, 'proficiencyLevel': 'Beginner',
         'dependencies': 'Arduino Uno; free online simulator: Adem Circuit'},
        how_to(g, link, image),
        {'@context': 'https://schema.org', '@type': 'SoftwareSourceCode', 'name': f"{g['h1']} — example sketch",
         'url': url + '#code', 'programmingLanguage': 'Arduino (C++)', 'runtimePlatform': 'Arduino Uno (ATmega328P)',
         'codeSampleType': 'full solution', 'license': 'https://creativecommons.org/publicdomain/zero/1.0/', 'text': g['code']},
        {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Ademvnion', 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Arduino simulator', 'item': SITE + '/arduino-simulator/'},
            {'@type': 'ListItem', 'position': 3, 'name': g['short'], 'item': url}]},
        {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in g['questions']]},
    ]
    ld_html = '\n'.join('<script type="application/ld+json">' + json.dumps(x, separators=(',', ':'), ensure_ascii=False) + '</script>' for x in ld)
    head = HEAD.format(title=esc(g['title']), description=esc(g['description']), url=url, image=image, ld=ld_html)

    b = ['<main>', '<div class="wrap narrow">',
         f'<p class="crumbs"><a href="/arduino-simulator/">Arduino simulator</a><span aria-hidden="true">/</span><a href="/arduino-simulator/#guides">Guides</a><span aria-hidden="true">/</span><span>{esc(g["short"])}</span></p>',
         '<div class="top">', f'<h1>{esc(g["h1"])}</h1>', f'<p class="lede">{g["lede"]}</p>',
         f'<div class="cta"><a class="btn primary" href="{link}">Run this circuit free</a><a class="btn ghost" href="#code">See the code</a></div>',
         '<p class="free">Opens in Adem Circuit, a free Arduino simulator. No download, no sign-up. '
         f'<time datetime="{UPDATED}">Updated {date_words(UPDATED)}</time>.</p>', '</div>']
    if has_shot:
        b += [f'<a class="shot" href="{link}" aria-label="Run this circuit in the simulator"><img src="{shot_rel}" width="1200" height="675" loading="eager" fetchpriority="high" '
              f'alt="{esc(g["short"])} wired to an Arduino Uno in the Adem Circuit simulator, running."></a>',
              '<p class="shotcap">The circuit on this page, running in the simulator. Click it to open and press Run.</p>']

    toc = ''.join(f'<a href="#{i}">{t}</a>' for i, t in SECTIONS if i != 'wiring' or g['wiring'])
    b += [f'<nav class="toc" aria-label="On this page">{toc}</nav>']
    b += ['<section id="need">', '<h2>What you need</h2>', '<div class="parts">' + ''.join(f'<span>{esc(p)}</span>' for p in g['parts']) + '</div>', '</section>']
    if g['wiring']:
        rows = ''.join(f'<tr><td>{esc(a)}</td><td class="pin">{esc(p) if p else "—"}</td><td class="why">{esc(w)}</td></tr>' for a, p, w in g['wiring'])
        b += ['<section id="wiring">', '<h2>Wiring</h2>', f'<table><thead><tr><th>Part</th><th>Arduino</th><th class="why">Why</th></tr></thead><tbody>{rows}</tbody></table>', '</section>']
    b += ['<section id="code">', '<div class="codebar"><h2 style="margin:0">The code</h2><button class="copy" data-for="sketch" type="button">Copy code</button></div>',
          f'<pre id="sketch">{code_html(g["code"])}</pre>',
          f'<div class="cta"><a class="btn primary" href="{link}">Run this code in the simulator</a></div>', '</section>',
          '<section id="how">', '<h2>How it works</h2>', '<ul class="list">' + ''.join(f'<li>{x}</li>' for x in g['how']) + '</ul>', '</section>',
          '<section id="try">', '<h2>Try this next</h2>', '<ul class="list diamond">' + ''.join(f'<li>{x}</li>' for x in g['try']) + '</ul>', '</section>',
          '<section id="problems">', '<h2>If it does not work</h2>', '<ul class="list hollow">' + ''.join(f'<li>{x}</li>' for x in g['problems']) + '</ul>', '</section>']
    qs = ''.join(f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in g['questions'])
    b += ['<section class="qa" id="questions">', '<h2>Questions</h2>', qs,
          f'<p class="qanote">Plain-text version for AI tools: <a href="/ai/arduino-{g["slug"]}.md">/ai/arduino-{g["slug"]}.md</a></p>', '</section>']
    others = ''.join(f'<a href="/arduino-simulator/{o["slug"]}/">{esc(o["short"])}</a>' for o in GUIDES if o is not g)
    b += ['<section class="end">', '<h2>More Arduino guides</h2>', f'<div class="more">{others}</div>', '</section>', '</div>', '</main>', COPY_JS]
    return head + '\n'.join(b) + FOOT


def main():
    write(os.path.join(OUT, 'guide.css'), CSS)
    index = []
    for g in GUIDES:
        link = '/circuit/' + share_hash(g)
        write(os.path.join(OUT, g['slug'], 'index.html'), page(g, link))
        index.append({'slug': g['slug'], 'title': g['h1'], 'link': link})
        print(f"arduino-simulator/{g['slug']}/  link {len(link)} chars")
    write(os.path.join(HERE, 'guides.json'), json.dumps(index, indent=1) + '\n')

    # The guide list on the landing page.
    landing = os.path.join(OUT, 'index.html')
    s = io.open(landing, encoding='utf-8').read()
    a, z = '<!-- guides:start -->', '<!-- guides:end -->'
    cards = ''.join(f'<a class="card" href="/arduino-simulator/{g["slug"]}/"><h3>{esc(g["short"])}</h3>'
                    f'<p>{esc(strip_tags(g["lede"]).split(". ")[0].rstrip("."))}.</p><span class="go">Read the guide →</span></a>' for g in GUIDES)
    block = (f'{a}\n  <section id="guides">\n    <div class="wrap">\n      <h2>Arduino guides, each with a circuit you can run</h2>\n'
             f'      <p class="sub">Wiring, code and the usual mistakes for each part. Every guide opens its circuit in the simulator.</p>\n'
             f'      <div class="grid">{cards}</div>\n    </div>\n  </section>\n{z}')
    if a in s:
        s = s[:s.index(a)] + block + s[s.index(z) + len(z):]
        write(landing, s)
        print('guide list -> arduino-simulator/index.html')
    else:
        print('no guides marker on the landing page - skipped')

    # Sitemap: add any guide URL that is missing (build_teardowns.py reads guides.py too).
    sm_path = os.path.join(ROOT, 'sitemap.xml')
    sm = io.open(sm_path, encoding='utf-8').read()
    add = ''.join(f'  <url>\n    <loc>{g["url"]}</loc>\n    <lastmod>{UPDATED}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n'
                  f'    <image:image>\n      <image:loc>{SITE}/img/guides/{g["slug"]}.webp</image:loc>\n    </image:image>\n  </url>\n'
                  for g in GUIDES if g['url'] not in sm)
    if add and 'xmlns:image' not in sm:
        print('sitemap: run inside-src/build_teardowns.py instead (it writes the image namespace)')
    elif add:
        write(sm_path, sm.replace('</urlset>', add + '</urlset>'))
        print('sitemap: +', add.count('<url>'))


if __name__ == '__main__':
    main()
