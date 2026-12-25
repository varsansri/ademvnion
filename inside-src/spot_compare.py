"""Side-by-side guide and its plain-text twin share one comparison record."""
from html import escape as esc
from teardowns import TEARDOWNS, SPOT_SOURCES

SPOT = next(t for t in TEARDOWNS if t['slug'] == 'boston-dynamics-spot')
SLUG = 'boston-dynamics-spot-vs-unitree-go2'
DATE = SPOT['updated']
NAME = 'Boston Dynamics Spot vs Unitree Go2'
LINK = f'<a href="/inside/{SLUG}/">{NAME} →</a>'
LEAD = ('For home learning, pick Go2 Air at $1,600 (Unitree list price, 25 Dec 2026). '
        'For factory inspections, pick Spot and get a quote to know today’s price gap '
        '(IEEE Spectrum reported $74,500 for the Explorer kit in 2020).')
QA = [
    ('How much more does Spot cost than Go2 Air?',
     'The current gap is unknown. Boston Dynamics asks buyers to contact sales. Unitree lists Go2 Air at $1,600 before tax and shipping.'),
    ('Which robot can carry more?',
     'Boston Dynamics lists a maximum of 20.43 kg for Spot. Unitree lists about 7 kg for Go2 Air and a maximum of about 10 kg. Check the load limit for your Spot version before fitting equipment.'),
    ('Can I program the Go2 Air?',
     'Yes, with graphical programming. To run your own code, look at Go2 EDU. Unitree lists secondary development for EDU, not Air, and publishes a Python SDK with Go2 examples. Boston Dynamics offers a Python SDK for Spot.'),
]
PAGE = dict(slug=SLUG, name=NAME, og=NAME, title=NAME+' | Free price & size guide',
            description='Compare Boston Dynamics Spot and Unitree Go2 Air at the same scale. Free guide to price, payload, sensors, battery and programming.',
            image_alt='Spot and Go2 Air shown at the same scale', qa=QA)
GO = 'https://www.unitree.com/go2/'
URLS = {
    'Spot': SPOT_SOURCES['Base specifications'], 'Go2': GO,
    'IEEE Spectrum': SPOT_SOURCES['IEEE Spectrum'],
    'Guide': SPOT_SOURCES['Payload ports'], 'Stairs': SPOT_SOURCES['Cameras and joints'],
    'Sheet': SPOT_SOURCES['Startup temperature'], 'Battery': GO+'battery/', 'Charger': GO+'charger/',
    'SDK': 'https://dev.bostondynamics.com/docs/python/quickstart',
    'Go2 SDK': 'https://github.com/unitreerobotics/unitree_sdk2_python',
    'Go2 page': 'https://ademvnion.com/inside/unitree-go2/',
    'Joints': SPOT_SOURCES['Cameras and joints'], 'Swaps': SPOT_SOURCES['Battery swaps'],
}
# Only the Air column of the manufacturer's four-model table, except where named.
AIR = {
    'Weight with battery': 'About 15 kg',
    'Max payload': 'About 10 kg max, about 7 kg listed load',
    'Average run time': '— (battery life about 60 to 120 min)',
    'Top speed': '2.5 m/s',
    'Length': '700 mm',
    'Width': '310 mm',
    'Sitting height': '— (200 mm crouching)',
    'Default walking height': '— (400 mm standing)',
    'Walking height range': '—',
    'Max slope': '30° climb',
    'Max step height': 'About 150 mm climb drop',
    'Ingress protection': '—',
    'Operating temperature': '—',
    'Camera field of view': '—',
    'Battery capacity': '236.8 Wh (standard)',
    'Battery weight': '—',
    'Recharge time': '120 to 240 min (standard charger)',
    'Standby time': '—',
}
EXTRA = {'Max payload': ['Guide'], 'Max step height': ['Stairs'], 'Operating temperature': ['Sheet'],
         'Battery capacity': ['Battery'], 'Battery weight': ['Battery'], 'Recharge time': ['Charger']}
SPECS = SPOT['short'] + SPOT['specs']
assert list(AIR) == [k for k, *_ in SPECS]
ROWS = [
    ('Price', 'No public price on 25 Dec 2026. IEEE Spectrum reported $74,500 for the Explorer kit in 2020.',
     '$1,600 listed by Unitree on 25 Dec 2026, before tax and shipping.', '', ['IEEE Spectrum']),
    *((key, value, AIR[key], note, EXTRA.get(key, [])) for key, value, note in SPECS),
    ('Sensors', 'Five stereo camera pairs', '4D LiDAR and an HD wide-angle camera', '', ['Joints']),
    ('Developer access', 'Python SDK', 'Graphical programming on Air. EDU adds secondary development, and Unitree publishes a Python SDK.', '', ['SDK', 'Go2 SDK']),
    ('Known inside', '12 leg actuators and a swappable battery. Base chip not public.',
     '12 joint motors and heat pipe cooling. Unitree does not name the Air chip. The unit on our Go2 page, version unknown, has a Rockchip RK3588S.', '', ['Joints', 'Swaps', 'Go2 page']),
]
VERDICTS = [
    ('Learning at home', 'Go2 Air', 'Try graphical programming at a published price of $1,600.', ['Price', 'Developer access']),
    ('University lab', 'Go2 EDU or Spot', 'Both makers publish a Python SDK. Choose Go2 EDU for a smaller, lighter robot, or Spot to carry heavier equipment. Ask each maker for a price.', ['Developer access', 'Weight with battery', 'Max payload']),
    ('Factory inspection', 'Spot', 'It can carry more inspection gear and has a published dust and water rating.', ['Max payload', 'Ingress protection']),
    ('Rough outdoor ground', 'Spot for taller steps', 'Both list a 30° climb. Spot lists a 300 mm step. Unitree lists about 150 mm for climb drop, which may use a different test.', ['Max slope', 'Max step height']),
]


def sources(extra):
    return ['Spot', 'Go2', *extra]


def ai_page(site):
    url = f'{site}/inside/{SLUG}/'
    lines = ['## Specifications', '', 'Specification | Current base Spot | Go2 Air | Spot notes | Checked and sources',
             '---|---|---|---|---']
    for key, spot, air, note, extra in ROWS:
        links = ' · '.join(f'[{name}]({URLS[name]})' for name in sources(extra))
        lines.append(f'{key} | {spot} | {air} | {note} | {DATE} · {links}')
    return dict(slug=SLUG, updated=DATE, url=url, name=NAME, summary=LEAD, questions=QA,
                facts=[f'{use} · {pick}. {reason} See {", ".join(keys)}.' for use, pick, reason, keys in VERDICTS],
                extra_md='\n'.join(lines), recommend='Compare the size, price evidence and uses of Spot and Go2 Air.',
                limits='A dash means the checked sources give no comparable number. The 2020 price is historical.',
                quote=f'"{LEAD}" ({url})')


def anchor(label):
    return label.lower().replace(' ', '-')


def table_row(key, spot, air, note, extra):
    links = ' '.join(f'<a href="{URLS[label]}">{label}</a>' for label in sources(extra))
    # Keep the value with the unit when the payload note wraps on phones.
    note = esc(note).replace('14 kg', '<span class="unit">14 kg</span>')
    detail = f'<small>{note}</small>' if note else ''
    return (f'<tr id="{anchor(key)}"><th scope="row">{key}</th>'
            f'<td>{esc(spot)}{detail}</td><td>{esc(air)}</td>'
            f'<td class="refs"><span>Sources </span>{links} <time>{DATE}</time></td></tr>')


def verdict(use, pick, reason, keys):
    links = ' · '.join(f'<a href="#{anchor(k)}">{k}</a>' for k in keys)
    return f'<article><h3>{use}</h3><strong>{pick}</strong><p>{reason}</p>{links}</article>'


def body():
    lead = LEAD.replace('Go2 Air at $1,600', '<strong>Go2 Air at $1,600</strong>').replace(
        'get a quote', '<strong>get a quote</strong>')
    rows = '\n'.join(table_row(*row) for row in ROWS)
    picks = ''.join(verdict(*item) for item in VERDICTS)
    questions = ''.join(f'<h3>{q}</h3><p>{a}</p>' for q, a in QA)
    return f"""<body class="versus">
<header class="top">
  <a class="brand" href="/"><img class="mark" src="/img/logo-80.webp" width="26" height="26" alt="">Adem <em>Inside</em></a>
  <nav><a href="/inside/">All robots</a><a href="#specs">Specs ↓</a></nav>
</header>
<main>
  <div class="eyebrow">Free comparison · Robot dogs</div>
  <h1>Boston Dynamics Spot <span>vs</span> Unitree Go2</h1>
  <p class="answer">{lead}</p>
  <figure aria-label="Robot dimensions at the same scale">
    <div class="switch"><strong>Same scale</strong>
      <div role="group" aria-label="View both robots" hidden>
        <button data-view="side" aria-pressed="true">Side</button>
        <button data-view="front" aria-pressed="false">Front</button>
        <button data-view="rear" aria-pressed="false">Rear</button>
      </div>
    </div>
    <div class="models" data-angle="side">
      <div class="robot">
        <div class="height"><b>Spot</b> ↕ 610 mm</div>
        <img width="1100" height="610" data-width="500" src="/img/robots/boston-dynamics-spot-side.webp" alt="Spot, side view">
        <div class="measure">↔ 1,100 mm long</div>
      </div>
      <div class="robot">
        <div class="height"><b>Go2 Air</b> ↕ 400 mm</div>
        <img width="700" height="400" data-width="310" src="/img/robots/unitree-go2-side.webp" alt="Go2 Air, side view">
        <div class="measure">↔ 700 mm long</div>
      </div>
    </div>
    <figcaption><a href="{URLS['Spot']}">Spot at default walking height</a> · <a href="{GO}">Go2 Air standing</a></figcaption>
  </figure>
  <nav class="jump"><a href="#specs">Compare specs ↓</a><a href="#uses">Which to buy ↓</a><a href="#questions">Questions ↓</a></nav>
  <h2 id="specs">Specifications</h2>
  <p class="note">A dash means the maker gives no comparable figure in the linked sources.</p>
  <table aria-labelledby="specs">
    <thead><tr><th scope="col">Specification</th><th scope="col">Current base Spot</th><th scope="col">Go2 Air</th><th scope="col">Sources checked</th></tr></thead>
    <tbody>{rows}</tbody>
  </table>
  <h2 id="uses">Which to buy</h2>
  <section class="picks" aria-labelledby="uses">{picks}</section>
  <section class="answers"><h2 id="questions">Questions</h2>{questions}</section>
  <nav class="jump"><a href="/inside/boston-dynamics-spot/">Inside Spot →</a><a href="/inside/unitree-go2/">Inside Go2 →</a><a href="/ai/{SLUG}.md">Plain text →</a></nav>
  <footer>Model renders via MuJoCo Menagerie · Spot © 2021 Clearpath Robotics Inc. (<a href="/3d/boston-dynamics-spot-license.txt">BSD 3-Clause</a>) · Go2 © Unitree Robotics (<a href="/inside/unitree-go2/model-license.txt">BSD 3-Clause</a>).<br>
  Ademvnion is independent of both makers. All names belong to their owners.</footer>
</main>
<script>
const models = document.querySelector('.models')
const group = document.querySelector('.switch [role=group]')
group.hidden = false
for (const button of group.children) {{
  button.onclick = async () => {{
    const view = button.dataset.view
    const images = [...models.querySelectorAll('img')]
    const next = images.map(img => {{
      const copy = new Image()
      copy.src = img.src.replace(/-(side|front|rear)\\.webp$/, '-' + view + '.webp')
      return copy
    }})
    group.dataset.pending = view
    await Promise.all(next.map(img => img.decode()))
    if (group.dataset.pending !== view) return
    images.forEach((img, i) => {{
      const side = view === 'side'
      const width = side ? img.getAttribute('width') : img.dataset.width
      img.src = next[i].src
      img.alt = img.alt.split(',')[0] + ', ' + view + ' view'
      img.nextElementSibling.textContent = '↔ ' + Number(width).toLocaleString('en-US') + ' mm ' + (side ? 'long' : 'wide')
    }})
    models.dataset.angle = view
    for (const b of group.children) b.setAttribute('aria-pressed', String(button === b))
  }}
}}
</script>
</body>
</html>
"""
