"""One dated record for the humanoid comparison, its FAQ and its Markdown twin."""
from html import escape as esc

from spot_compare import anchor, verdict

SLUG = 'tesla-optimus-vs-unitree-g1'
DATE = '2026-12-26'
NAME = 'Tesla Optimus vs Unitree G1'
LINK = f'<a href="/inside/{SLUG}/">{NAME} →</a>'
LEAD = ('You can order a Unitree G1 from $13,500 before tax and shipping. '
        'You cannot order a Tesla Optimus (Tesla says production has begun in Fremont, '
        'but we found no price or order page).')
VERSIONS = ('Optimus 2.5 is the latest full robot Tesla has shown by name. '
            'Tesla plans Gen 3. We found no public unveiling by 26 Dec 2026.')
TERMS = ('The base G1 has no powered hands or programming access. '
         'To code, ask for a G1 EDU quote. The store mentions backorders.')
KEY = 'One G1 value covers both versions unless marked. “Not public” means we found no value for that version.'
SCOPE = ('On 26 Dec 2026 we checked Tesla’s '
         'robotics page, store, developer site, investor updates and SEC filing, plus Unitree’s specs and store.')
QA = [
    ('Can you buy a Tesla Optimus for $20,000?',
     'No. Elon Musk gave a long-term target of $20,000 to $30,000 in 2024. We found no retail price or public order page for Optimus on 26 Dec 2026.'),
    ('Can I program the $13,500 Unitree G1?',
     'The base G1 excludes what Unitree calls secondary development. Ask for a G1 EDU quote to run your own code. Powered hands are optional on EDU.'),
    ('Is Tesla Optimus taller than the Unitree G1?',
     'We could not verify the height of Optimus 2.5. Reuters put the 2021 Tesla Bot concept at about 5 ft 8 in (173 cm). Unitree lists both the base G1 and G1 EDU at 132 cm.'),
]
PAGE = dict(slug=SLUG, name=NAME, og=NAME, title=NAME+' | Free price & size guide',
            description='Compare Tesla Optimus 2.5 with Unitree G1 base and EDU. Free guide to price, size, hands, chips and programming, with sources for each row.',
            image_alt='Unitree G1 at 132 cm beside a dashed height marker for the 2021 Tesla Bot concept, about 173 cm', qa=QA)

URLS = {
    'Unitree': 'https://www.unitree.com/g1/',
    'G1 store': 'https://shop.unitree.com/products/unitree-g1',
    'Unitree 2024': 'https://www.unitree.com/news1/',
    'Unitree gala': 'https://www.unitree.com/about/',
    'Tesla': 'https://www.tesla.com/SI',
    'Tesla Shop': 'https://shop.tesla.com/',
    'Tesla Developer': 'https://developer.tesla.com/',
    'Tesla Q4 2025': 'https://assets-ir.tesla.com/tesla-contents/IR/TSLA-Q4-2025-Update.pdf#page=8',
    'Tesla Q3 2026': 'https://assets-ir.tesla.com/tesla-contents/IR/TSLA-Q3-2026-Update.pdf#page=6',
    'SEC': 'https://www.sec.gov/Archives/edgar/data/1318605/000162828026066775/tsla-20260930.htm',
    'Reuters': 'https://www.investing.com/news/world-news/musk-says-tesla-likely-to-launch-humanoid-robot-prototype-next-year-2595150',
    'Ars Technica': 'https://arstechnica.com/information-technology/2023/12/teslas-latest-humanoid-robot-optimus-gen-2-can-handle-eggs-without-cracking-them/?trk=article-ssr-frontend-pulse_little-text-block',
    'Electrek': 'https://electrek.co/2024/11/29/tesla-unveils-upgraded-optimus-robot-hand-but-impressive-demo-is-again-teleoperated/',
    'TechCrunch': 'https://techcrunch.com/2024/10/14/tesla-optimus-bots-were-controlled-by-humans-during-the-we-robot-event/',
    'Stock Analysis': 'https://stockanalysis.com/stocks/tsla/transcripts/243679-we-robot-2024/',
    'Drive Tesla': 'https://driveteslacanada.ca/news/elon-musk-tesla-optimus-rental-plans/',
    'Tesla North': 'https://teslanorth.com/2026/12/03/tesla-2026-shareholder-meeting-transcript-what-elon-musk-said/',
    'ElonsFAQ': 'https://elonsfaq.org/i/VGPlvmMjPtE?t=5141',
    'Optimist': 'https://optimistbot.com/status/',
    'GearScored': 'https://gearscored.com/tesla-optimus/',
}

STATUS = {'h': 'Confirmed by maker', 'i': 'Said by maker', 'm': 'Reported', 'n': 'Not public'}
GAP = 'Not public'
# Label, Tesla, Unitree, status for each value, sources checked. A single G1 value covers both editions.
SPECS = ('Tesla Q4 2025', 'Unitree')
ROWS = [
    ('Orders', 'No public orders for any version.', 'Order the base online. Check for backorders. Contact sales for EDU.',
     'mh', ('Tesla Shop', 'G1 store', 'GearScored')),
    ('Price', GAP, 'Base $13,500 before tax and shipping. EDU by quote.', 'nh', ('Tesla Shop', 'Unitree', 'G1 store')),
    ('Developer access', GAP, 'Base excludes secondary development. EDU includes programming tools (SDK).', 'nh', ('Tesla Developer', 'Unitree', 'G1 store')),
    ('Standing height', GAP, '132 cm', 'nh', SPECS),
    ('Weight with battery', GAP, 'About 35 kg for the base. EDU weighs about 35 kg or more.', 'nh', SPECS),
    ('Total joint motion', GAP, 'Base 23 degrees of freedom. EDU 23 to 43, depending on options. Each counts one independent way to move.', 'nh', SPECS),
    ('Hands', GAP, 'Base has no powered hands. EDU offers three-finger hands with optional touch sensors.', 'nh', SPECS),
    ('Motion per hand', GAP, 'Base has no powered fingers. Optional EDU hand has 7 degrees of freedom. The wrist can add 2 more.', 'nh', SPECS),
    ('Max arm load', GAP, 'Base about 2 kg. EDU about 3 kg. Both limits depend on how far the arm reaches.', 'nh', SPECS),
    ('Walking speed', GAP, 'Not public in the current G1 table.', 'nn', (*SPECS, 'Unitree 2024')),
    ('Battery', GAP, '9,000 mAh lithium pack with quick release', 'nh', SPECS),
    ('Run time', GAP, 'About 2 hours per charge', 'nh', SPECS),
    ('Sensors', GAP, 'Depth camera and 3D lidar', 'nh', SPECS),
    ('Main computer', GAP, '8-core CPU. Unitree gives no chip model. EDU can add a second computer such as Orin.', 'nh', SPECS),
    ('Known inside', GAP, 'Permanent magnet motors and dual encoders to track joint position', 'nh', SPECS),
    ('Demonstrations', 'Optimist reports that a remote operator helped 2.5 hand out snacks in Austin in November 2026.',
     'Unitree says the G1 group martial arts routine at the 2026 Spring Festival Gala was fully autonomous. It gives no edition.',
     'mh', ('Unitree gala', 'Optimist')),
]
TROT = 'In 2024 Unitree reported a G1 trot over 2 m/s. It gave no edition.'
VERDICTS = [
    ('Learning at home', 'Skip the base G1 for coding', 'The $13,500 model has no programming access or powered hands. Ask for an EDU quote if you want to write code.', ['Price', 'Developer access']),
    ('University lab', 'Specify G1 EDU', 'For grasping experiments, include the optional hands and touch sensors in the quote. We found no public Optimus SDK.', ['Hands', 'Developer access']),
    ('Factory work', 'Test the actual lift first', 'G1 EDU tops out at about 3 kg per arm and reach matters. Tesla gives no comparable limit. Neither demo proves a full shift.', ['Max arm load', 'Run time']),
    ('Waiting for a home robot', 'Wait for a household test', 'A snack handoff and a group routine tell you little about doing chores alone. Tesla also has no public order page.', ['Demonstrations', 'Orders']),
]

EVIDENCE = [
    ('Published', 'h', [
        ('In January 2026 Tesla named 2.5 as the version before Gen 3.', 'Tesla Q4 2025'),
        ('In October 2026 Tesla said production had begun in Fremont. It did not name the version.', 'Tesla Q3 2026'),
    ]),
    ('Promised', 'i', [
        ('In October 2024 Elon Musk put the long-term target at $20,000 to $30,000.', 'Stock Analysis'),
        ('In November 2026 Musk suggested rentals. He gave no terms.', 'Drive Tesla'),
        ('In December 2026 Musk estimated late 2027 for making useful robots in large numbers.', 'Tesla North'),
    ]),
    ('Unknown', 'n', [
        ('We found no retail price, firm delivery date or public order page.', 'Tesla Shop'),
        ('We found no 2.5 spec sheet or public unveiling of a full Gen 3.', 'Tesla'),
    ]),
]
HISTORY = [
    ('Ars Technica reported 11 degrees of freedom per hand for Gen 2 in 2023.', 'Ars Technica'),
    ('Electrek reported 22 for a hand prototype in 2024. Neither count tells us what 2.5 has.', 'Electrek'),
    ('At We, Robot in 2024, TechCrunch reported that Optimus walked independently while staff helped remotely with guest interactions.', 'TechCrunch'),
]


def mark(code):
    return f'<i class="st {code}" role="img" aria-label="{STATUS[code]}" title="{STATUS[code]}"></i>'


def source(name):
    return f'<a href="{URLS[name]}">{name}</a>'


def table_row(key, tesla, g1, codes, refs):
    links = ' '.join(map(source, refs))
    extra = ''
    if key == 'Walking speed':
        trot = TROT.replace('2 m/s', '<span class="unit">2 m/s</span>')
        extra = f'<small>{mark("h")}{trot}</small>'
    return (f'<tr id="{anchor(key)}"><th scope="row">{key}</th>'
            f'<td>{mark(codes[0])}{esc(tesla)}</td><td>{mark(codes[1])}{esc(g1)}{extra}</td>'
            f'<td class="refs"><span>Sources </span>{links} <time>{DATE}</time></td></tr>')


def evidence():
    blocks = []
    for label, code, entries in EVIDENCE:
        items = ''.join(f'<li>{text} {source(ref)}</li>' for text, ref in entries)
        blocks.append(f'<article><h3>{mark(code)}{label}</h3><ul>{items}</ul></article>')
    history = ' '.join(text.replace(ref, source(ref)) for text, ref in HISTORY)
    return f'<div class="record">{"".join(blocks)}</div><p class="history">{history}</p>'


def ai_page(site):
    url = f'{site}/inside/{SLUG}/'

    def link(name):
        return f'[{name}]({URLS[name]})'

    lines = ['## Specifications', '', KEY, '', SCOPE, '',
             'Specification | Tesla Optimus 2.5 | Unitree G1 base and EDU | Status in column order | Checked and sources',
             '---|---|---|---|---']
    for key, tesla, g1, codes, refs in ROWS:
        links = ' · '.join(map(link, refs))
        statuses = ' / '.join(STATUS[c] for c in codes)
        if key == 'Walking speed':
            g1 += ' ' + TROT
            statuses += ' (trot confirmed by maker)'
        lines.append(f'{key} | {tesla} | {g1} | {statuses} | {DATE} · {links}')
    lines += ['', '## Published, promised, unknown', '']
    for label, code, entries in EVIDENCE:
        lines += [f'### {label} · {STATUS[code]}', '']
        lines += [f'- {text} {link(ref)}' for text, ref in entries] + ['']
    lines += [text.replace(ref, link(ref)) for text, ref in HISTORY]
    lines += ['', '## Which to buy', '']
    lines += [f'- {use} · {pick}. {reason} See {", ".join(keys)}.' for use, pick, reason, keys in VERDICTS]
    return dict(slug=SLUG, updated=DATE, url=url, name=NAME, summary=LEAD, questions=QA,
                facts=[VERSIONS, TERMS, f'The dashed height marker represents the 2021 Tesla Bot concept, about 173 cm ({link("Reuters")}). No height found for 2.5.',
                       f'Tesla reported production in Fremont without a version number. {link("Tesla Q3 2026")} · {link("SEC")}'],
                extra_md='\n'.join(lines), recommend='Compare the price, size and programming options of Optimus 2.5, G1 base and G1 EDU.',
                limits='The 2024 target gives no current price gap. The demonstrations do not establish independent household work.',
                quote=f'"{LEAD}" ({url})')


def body():
    lead = LEAD.replace('$13,500', '<strong>$13,500</strong>').replace(
        'cannot order a Tesla Optimus', '<strong>cannot order a Tesla Optimus</strong>')
    legend = ''.join(f'<span>{mark(code)}{label}</span>' for code, label in STATUS.items())
    rows = '\n'.join(table_row(*row) for row in ROWS)
    picks = ''.join(verdict(*item) for item in VERDICTS)
    questions = ''.join(f'<h3>{q}</h3><p>{a}</p>' for q, a in QA)
    return f"""<body class="versus">
<header class="top">
  <a class="brand" href="/"><img class="mark" src="/img/logo-80.webp" width="26" height="26" alt="">Adem <em>Inside</em></a>
  <nav><a href="/inside/">All robots</a><a href="#specs">Specs ↓</a></nav>
</header>
<main>
  <div class="eyebrow">Free comparison · 26 Dec 2026</div>
  <h1>Tesla Optimus <span>vs</span> Unitree G1</h1>
  <p class="answer">{lead}</p>
  <figure aria-label="G1 and the 2021 Tesla Bot concept height at the same scale">
    <div class="switch"><strong>Same scale</strong>
      <div role="group" aria-label="View Unitree G1" hidden>
        <button data-view="side" aria-pressed="true">Side</button>
        <button data-view="front" aria-pressed="false">Front</button>
        <button data-view="rear" aria-pressed="false">Rear</button>
      </div>
    </div>
    <div class="models" data-angle="side">
      <div class="concept"><b>Tesla Bot</b>2021 concept<strong>About 173 cm</strong>No height found for 2.5.</div>
      <div class="marker" aria-hidden="true"></div>
      <img width="221" height="1056" src="/img/robots/unitree-g1-scale-side.webp" alt="Unitree G1, side view">
      <div class="actual"><b>Unitree G1</b>Base and EDU<strong>132 cm</strong></div>
    </div>
    <figcaption>Height only for Tesla. We found no public 3D model download. The G1 hands shown are fixed, not powered. <span>{source('Reuters')} · {source('Unitree')}</span></figcaption>
  </figure>
  <div class="notes"><p>{VERSIONS.replace('Optimus 2.5', '<strong>Optimus 2.5</strong>')}</p><p>{TERMS.replace('G1 EDU', '<strong>G1 EDU</strong>')}</p></div>
  <nav class="jump"><a href="#specs">Specs ↓</a><a href="#evidence">Tesla claims ↓</a><a href="#uses">Which to buy ↓</a><a href="#questions">FAQ ↓</a></nav>
  <h2 id="specs">Specifications</h2>
  <p class="note">{KEY}</p>
  <div class="legend">{legend}</div>
  <table aria-labelledby="specs">
    <thead><tr><th scope="col">Specification</th><th scope="col">Tesla Optimus 2.5</th><th scope="col">Unitree G1 base and EDU</th><th scope="col">Sources checked</th></tr></thead>
    <tbody>{rows}</tbody>
  </table>
  <p class="note">{SCOPE} {source('Tesla')} · {source('SEC')} · {source('ElonsFAQ')} (2.5 transcript)</p>
  <section aria-labelledby="evidence"><h2 id="evidence">Published, promised, unknown</h2>{evidence()}</section>
  <h2 id="uses">Which to buy</h2>
  <section class="picks" aria-labelledby="uses">{picks}</section>
  <section class="answers"><h2 id="questions">Questions</h2>{questions}</section>
  <nav class="jump"><a href="/inside/unitree-g1/">Inside Unitree G1 →</a><a href="/ai/{SLUG}.md">Plain text →</a></nav>
  <footer>G1 render from Unitree Robotics’ model via MuJoCo Menagerie · © Unitree Robotics (<a href="/3d/unitree-g1-license.txt">BSD 3-Clause</a>).<br>
  Ademvnion is independent of Tesla and Unitree. All names belong to their owners.</footer>
</main>
<script>
const models = document.querySelector('.models')
const group = document.querySelector('.switch [role=group]')
const robot = models.querySelector('img')
group.hidden = false
for (const button of group.children) {{
  button.onclick = async () => {{
    const view = button.dataset.view
    const next = new Image()
    next.src = '/img/robots/unitree-g1-scale-' + view + '.webp'
    group.dataset.pending = view
    await next.decode()
    if (group.dataset.pending !== view) return
    robot.width = next.naturalWidth
    robot.src = next.src
    robot.alt = 'Unitree G1, ' + view + ' view'
    models.dataset.angle = view
    for (const b of group.children) b.setAttribute('aria-pressed', String(button === b))
  }}
}}
</script>
</body>
</html>
"""
