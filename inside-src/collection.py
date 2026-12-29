"""Comparison facts for the robot collection and its plain-text twin."""
import json
from pathlib import Path
from teardowns import GO2_KEYS, TEARDOWNS, SPOT_SOURCES, H2_SOURCES, H2_PRICE

UNKNOWN = '—'

# Values taken from each robot's teardown. The arm's cost is a build estimate.
HAND_BUILT = [
    dict(slug='unitree-go2', name='Unitree Go2', kind='Robot dog',
         brain='Rockchip RK3588S (matched)', connectivity='4G, Wi-Fi 6, Bluetooth, UWB, Ethernet',
         parts='Quectel EG25-G, Realtek RTL8852BU, 12 leg motors', count=17),
    dict(slug='so-arm101', name='SO-ARM101', kind='Robot arm',
         brain='Runs from your computer (USB)', connectivity='USB-C / serial bus', battery='Wall adapter (5 V, 5 A)',
         price='≈$146 to build', parts='6 STS3215 servos, Waveshare Bus Servo Adapter (A), printed links',
         count=18),
]

SPECS = {
    'roborock-s8-pro-ultra': dict(brain='Allwinner MR813 (matched)', connectivity='Wi-Fi',
                                    parts='Realtek 8189FTV, rotating LiDAR, front optics'),
    'mammotion-luba-2-awd': dict(brain='Not readable', connectivity='4G, Wi-Fi, Bluetooth',
                                parts='Fibocom NL668-AM, PM303 survey antenna, twin 24 V motors'),
    'ecovacs-deebot-x8-pro-omni': dict(brain='Rockchip RK3562', connectivity='Wi-Fi, Bluetooth',
                                      parts='Nidec motor board, roller mop, separate microphone board'),
    'unitree-r1': dict(brain='Rockchip RK3588S2 + RDK X5', connectivity='Wi-Fi 6, Bluetooth 5.2, remote radio',
                       parts='Separate head computer, Realtek RTL8852BU, optional EDU Orin'),
    'unitree-g1': dict(brain='Rockchip RK3588S', connectivity='Wi-Fi 6, Bluetooth, remote radio',
                       parts='711A / 711B joint drivers, 711-EXT-IMU, Realtek wireless module'),
    'unitree-go1': dict(brain='NVIDIA Tegra X1, Broadcom BCM2711', connectivity='4G, Wi-Fi, UWB, GPS',
                        parts='Jetson modules, Raspberry Pi CM4 Lite, Quectel EG25-G, stereo cameras'),
    'roborock-qrevo-curv-2-flow': dict(brain='Main chip under shield', connectivity='Wi-Fi', battery='14.4 V, 5,200 mAh (74.88 Wh)',
                                      parts='Beryl Lite main board, shielded processor, DY-07 LiDAR, blower fan'),
    'segway-navimow-x3': dict(brain='Allwinner MR527', connectivity='4G, Wi-Fi, Bluetooth, sub-GHz radio',
                             battery='21.6 V, 12,800 mAh (276.5 Wh; X390)',
                             parts='Quectel EC25, GigaDevice GD32F427, NBCF2213A battery'),
}

# Maker listings and specifications checked 2026-12-19. Prices are USD.
CHECKED = '2026-12-19'
MAKER = {
    'unitree-h2': dict(price=H2_PRICE, price_value=29900, checked='2026-12-29',
                       weight='≈70 kg with battery', weight_value=70, battery='972 Wh',
                       brain='Intel Core i5', connectivity='Wi-Fi 6, Bluetooth 5.2',
                       parts='31 body joints, binocular camera, removable battery', sources=H2_SOURCES),
    'boston-dynamics-spot': dict(
        price='Not public', weight='33.8 kg (current base with battery)', weight_value=33.8,
        battery='564 Wh (current base)', checked='2026-12-25',
        brain='Not public', connectivity='Wi-Fi, Ethernet',
        parts='Current base · 5 stereo camera pairs, 12 leg actuators, swappable battery',
        sources=SPOT_SOURCES),
    'roborock-s8-pro-ultra': dict(
        price='$1,299.99 (trade-in)', price_value=1299.99, weight='14.1 kg (with dock)', weight_value=14.1,
        battery='14.4 V, 5,200 mAh', checked='2026-12-22',
        sources={'US trade-in listing (out of stock)': 'https://us.roborock.com/a/shop/products/roborock-s8-pro-ultra-vacuum',
                 'Robot and dock weight': 'https://roborockstore.com.au/products/roborock-s8-pro-ultra',
                 'Battery and Wi-Fi in the manual': 'https://support.roborock.com/hc/de/article_attachments/17992476597145',
                 'Navigation and cleaning': 'https://us.roborock.com/products/roborock-s8-pro-ultra'}),
    'mammotion-luba-2-awd': dict(
        price='Price not confirmed', weight='17.65 kg (3000 Standard)', weight_value=17.65,
        battery='21.6 V, 4.5 Ah or 9.6 Ah', checked='2026-12-22',
        sources={'Original series, weight, mowing time and connectivity': 'https://support.mammotion.com/portal/en/kb/articles/luba-2-awd-series-specifications'}),
    'ecovacs-deebot-x8-pro-omni': dict(
        price='$1,099.99 (out of stock)', price_value=1099.99, weight='5.3 ± 0.1 kg', weight_value=5.3,
        battery='6,400 mAh (US Pro), 5,200 mAh (test unit)', checked='2026-12-22',
        sources={'US price, chip, weight and battery': 'https://www.ecovacs.com/us/shop/deebot-robotic-vacuum-cleaner/deebot-x8-pro-omni',
                 'Model and wireless setup': 'https://site-static.ecovacs.com/upload/us/file/support/2025/02/12/075606_1778%24DEEBOTX8Family.pdf',
                 'X8 and X8 Pro differences': 'https://www.ecovacs.com/global/campaign/deebot-x8-family'}),
    'unitree-r1': dict(price='From $4,900 (Air)', price_value=4900, weight='≈27 kg (Air); ≈29 kg (R1/EDU)', weight_value=27,
                       battery='Quick-release lithium battery; ≈1 h', checked='2026-12-20',
                       sources={'Price / weight / runtime / specs': 'https://www.unitree.com/R1/'}),
    'unitree-g1': dict(price='From $13,500', price_value=13500, weight='≈35 kg', weight_value=35,
                       battery='46.8 V nominal, 9,000 mAh (13-cell series)',
                       sources={'Price / weight / battery capacity': 'https://www.unitree.com/g1/',
                                'Battery and charger manual': 'https://marketing.unitree.com/article/en/G1/Battery_Charger.html'}),
    'unitree-go2': dict(price='From $1,600', price_value=1600, weight='≈15 kg', weight_value=15,
                        battery='29.6 V, 8,000 mAh (236.8 Wh)',
                        sources={'Price / weight': 'https://www.unitree.com/go2/',
                                 'Battery': 'https://www.unitree.com/go2/battery/'}),
    'unitree-go1': dict(price='$2,700 (launch; out of stock)', price_value=2700, weight='12 kg', weight_value=12,
                        battery='22.2 V nominal, 6,000 mAh (133.2 Wh)',
                        sources={'Launch price': 'https://www.unitree.com/mobile/go1/',
                                 'Availability': 'https://shop.unitree.com/apps/geo/products/unitreeyushutechnologydog-artificial-intelligence-companion-bionic-companion-intelligent-robot-go1-quadruped-robot-dog',
                                 'Weight': 'https://www.unitree.com/go1/',
                                 'Battery (voltage calculated from rated Wh / Ah)': 'https://www.unitree.com/mobile/go1/battery/'}),
    'segway-navimow-x3': dict(price='From $1,999 (X315; sold out)', price_value=1999,
                             weight='19.90 kg (X390)', weight_value=19.90,
                             sources={'Price (lowest US listing, sold out)': 'https://navimow.com/products/segway-navimow-x315',
                                      'Available X330 ($2,299)': 'https://navimow.com/collections/navimow/products/segway-navimow-x330',
                                      'Weight and battery (X390, manual pages 14-15)': 'https://segwaynavimow.zendesk.com/hc/en-us/article_attachments/55079391185945#page=14',
                                      'Battery (X390 test unit)': 'https://ademvnion.com/inside/segway-navimow-x3/'}),
    'roborock-qrevo-curv-2-flow': dict(price='From $599.99', price_value=599.99,
                                     weight='14.33 kg (with dock)', weight_value=14.33,
                                     sources={'Price': 'https://us.roborock.com/a/shop/products/roborock-qrevo-curv-2-flow',
                                              'Weight / battery capacity': 'https://us.roborock.com/products/roborock-qrevo-curv-2-flow',
                                              'Battery voltage': 'https://ademvnion.com/inside/roborock-qrevo-curv-2-flow/'}),
    'so-arm101': dict(price_value=146, weight='≈0.754 kg (build estimate)', weight_value=.754,
                      sources={'Build estimate / weight / power': 'https://ademvnion.com/inside/so-arm101/'}),
}

ILLUSTRATED = {'segway-navimow-x3'}

TYPE_GROUPS = {'Humanoid robot': 'humanoid', 'Robot dog': 'dog', 'Robot arm': 'arm',
               'Robot vacuum': 'home', 'Robot lawn mower': 'home'}

COMPARISON = [('name', 'Robot'), ('kind', 'Type'), ('price', 'Price / build cost'),
              ('brain', 'Main computer chip'), ('connectivity', 'Connectivity'),
              ('battery', 'Battery / power'), ('weight', 'Weight'), ('count', 'Parts identified')]

COUNT_NOTE = ('Counts are parts table entries for commercial robots and model parts shown for the arm. '
              'Entries can include groups of parts and components whose markings are unreadable. '
              'A dash means no reliable figure is available. US maker prices were checked December 19–29, 2026, before tax and shipping. '
              'The arm is a build estimate. Specs and internals may vary by version.')


def robots():
    rows = [dict(row) for row in HAND_BUILT]
    for t in TEARDOWNS:
        short = {label: value for label, value, note in t['short']}
        row = dict(slug=t['slug'], name=t['name'], kind=t['kind'], count=len(t['table']),
                   brain=short.get('Brain', UNKNOWN),
                   parts=', '.join(value for label, value, note in t['short'][:3]))
        row.update(SPECS.get(t['slug'], {}))
        row.update(t.get('comparison', {}))
        rows.append(row)
    for row in rows:
        row.update(MAKER.get(row['slug'], {}))
        row['image'] = f"/img/robots/{row['slug']}-card." + ('svg' if row['slug'] in ILLUSTRATED else 'webp')
        row['image_alt'] = row['name'] + (' line illustration' if row['slug'] in ILLUSTRATED else ' rendered from our 3D model')
        for key in ('price', 'brain', 'connectivity', 'battery', 'weight'):
            row.setdefault(key, UNKNOWN)
        row['group'] = TYPE_GROUPS.get(row['kind'], 'other')
    order = {'humanoid': 0, 'dog': 1, 'arm': 2, 'home': 3, 'other': 4}
    return sorted(rows, key=lambda row: order[row['group']])


def comparison_markdown():
    lines = ['## Compare robots', '', '| ' + ' | '.join(label for key, label in COMPARISON) + ' |',
             '| ' + ' | '.join('---' for _ in COMPARISON) + ' |']
    for row in robots():
        values = [str(row[key]) for key, label in COMPARISON]
        values[0] = f"[{row['name']}](https://ademvnion.com/inside/{row['slug']}/)"
        lines.append('| ' + ' | '.join(values) + ' |')
    lines += ['', COUNT_NOTE, '', '### Specification sources', '']
    for row in robots():
        sources = '; '.join(f'[{label}]({url})' for label, url in row.get('sources', {}).items())
        lines.append(f"- {row['name']} ({row.get('checked', CHECKED)}): {sources}.")
    lines += ['', '## Key parts by robot', '']
    lines += [f"- {row['name']}: {row['parts']}." for row in robots()]
    lines += ['', '## Same part in several robots', '']
    for key, appearances in shared_groups():
        if len({slug for slug, name, label in appearances}) > 1:
            title = part_title(key, appearances)
            details = ' · '.join(f'{name} ({label})' for slug, name, label in appearances)
            lines.append(f'- **{title}** — {details}.')
    return '\n'.join(lines)


def shared_index():
    """key -> [(slug, name, part label)] across every robot, Go2 included."""
    idx = {}
    for t in TEARDOWNS:
        for part, printed, role, st, key in t['table']:
            if key:
                idx.setdefault(key, []).append((t['slug'], t['name'], f'{part}: {printed}'))
    for key, label in GO2_KEYS['keys'].items():
        idx.setdefault(key, []).append((GO2_KEYS['slug'], GO2_KEYS['name'], label))
    return idx


def shared_groups():
    return sorted(((key, items) for key, items in shared_index().items()
                   if len({slug for slug, _, _ in items}) > 1),
                  key=lambda pair: -len({slug for slug, _, _ in pair[1]}))


def part_title(key, appearances):
    return GO2_KEYS['keys'].get(key, appearances[0][2]).removesuffix(' (chips ground blank)').removesuffix(' (matched from the identical G1 board)')


def part_anchor(key):
    return 'component-' + key


def comparison_parts(row):
    """List identified parts, keyed by shared identity where available."""
    slug = row['slug']
    for t in TEARDOWNS:
        if t['slug'] == slug:
            return {key or f"{slug}-{i}": part_title(key, [(slug, row['name'], f'{part}: {printed}')])
                    for i, (part, printed, _, _, key) in enumerate(t['table'])}
    if slug == GO2_KEYS['slug']:
        return {**{key: part_title(key, [(slug, row['name'], label)]) for key, label in GO2_KEYS['keys'].items()}, **{f'{slug}-{i}': name for i, name in enumerate((
            '712 main board', 'Qualcomm WTR2965',
            'LB-Link BL-M8852BU1', 'UWB board', '12 leg motor drivers', 'LD BOT V0.2.6',
            '712 ETH FPC', 'Two blower fans', 'Antennas'))}}
    if slug == 'so-arm101':
        data = json.loads((Path(__file__).resolve().parent.parent / 'inside/so-arm101/data.json').read_text(encoding='utf-8'))
        return {f'{slug}-{part["id"]}': part['name'] for part in data['parts']}
    return {}
