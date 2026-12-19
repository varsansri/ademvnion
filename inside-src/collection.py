"""Comparison facts for the robot collection and its plain-text twin."""
from teardowns import GO2_KEYS, TEARDOWNS

UNKNOWN = '—'

# Values taken from each robot's teardown. The arm's cost is a build estimate.
HAND_BUILT = [
    dict(slug='unitree-go2', name='Unitree Go2', kind='Robot dog',
         brain='Rockchip RK3588S (matched)', connectivity='4G, Wi-Fi 6, Bluetooth, UWB, Ethernet',
         parts='Quectel EG25-G, Realtek RTL8852BU, 12 leg motors', count=17),
    dict(slug='so-arm101', name='SO-ARM101', kind='Robot arm',
         brain='— (external computer)', connectivity='USB-C / serial bus', battery='Wall adapter (5 V, 5 A)',
         price='≈$146 to build', parts='6 STS3215 servos, Waveshare Bus Servo Adapter (A), printed links',
         count=18, image='/img/arm-poster.webp'),
]

SPECS = {
    'unitree-g1': dict(brain='Rockchip RK3588S', connectivity='Wi-Fi 6, Bluetooth, remote radio',
                       parts='711A / 711B joint drivers, 711-EXT-IMU, Realtek wireless module'),
    'unitree-go1': dict(brain='NVIDIA Tegra X1, Broadcom BCM2711', connectivity='4G, Wi-Fi, UWB, GPS',
                        parts='Jetson modules, Raspberry Pi CM4 Lite, Quectel EG25-G, stereo cameras'),
    'roborock-qrevo-curv-2-flow': dict(connectivity='Wi-Fi', battery='14.4 V, 5200 mAh (74.88 Wh)',
                                      parts='Beryl Lite main board, shielded processor, DY-07 LiDAR, blower fan'),
    'segway-navimow-x3': dict(brain='Allwinner MR527', connectivity='4G, Wi-Fi, Bluetooth, sub-GHz radio',
                             battery='21.6 V, 12,800 mAh (276.5 Wh)',
                             parts='Quectel EC25, GigaDevice GD32F427, NBCF2213A battery'),
}

TYPE_GROUPS = {'Humanoid robot': 'humanoid', 'Robot dog': 'dog', 'Robot arm': 'arm',
               'Robot vacuum': 'home', 'Robot lawn mower': 'home'}

COMPARISON = [('name', 'Robot'), ('kind', 'Type'), ('price', 'Price / build cost'),
              ('brain', 'Main computer chip'), ('connectivity', 'Connectivity'),
              ('battery', 'Battery / power'), ('count', 'Parts catalogued')]

COUNT_NOTE = ('Counts are teardown table entries for commercial robots and model parts shown for the arm. '
              'Entries can include groups of parts and components whose markings are unreadable. '
              'A dash means the detail is unavailable in the teardown.')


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
        for key in ('price', 'brain', 'connectivity', 'battery'):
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
    lines += ['', COUNT_NOTE, '', '## Key parts by robot', '']
    lines += [f"- {row['name']}: {row['parts']}." for row in robots()]
    lines += ['', '## Same part in several robots', '']
    for key, appearances in shared_index().items():
        if len({slug for slug, name, label in appearances}) > 1:
            title = GO2_KEYS['keys'].get(key, appearances[0][2])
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
