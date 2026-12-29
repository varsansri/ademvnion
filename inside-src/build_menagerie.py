"""A MuJoCo Menagerie robot -> the files the cartoon 3D viewer (/3d/toon.js) loads.

Usage: python build_menagerie.py go1      (or g1)
       python build_menagerie.py h2 PATH_TO/h2-model   (Unitree unitree_rl_mjlab, Apache-2.0)
       python build_menagerie.py spot PATH_TO/boston_dynamics_spot

Source folders (raw meshes are not committed; re-download from
github.com/google-deepmind/mujoco_menagerie if missing):
  go1/  unitree_go1  go1.xml + assets/*.stl   (Unitree, BSD-3-Clause)
  g1/   unitree_g1   g1.xml  + assets/*.STL   (Unitree, BSD-3-Clause)
  spot  boston_dynamics_spot at 0b8773ab, spot.xml + assets/*.obj (Clearpath, BSD-3-Clause)

Writes to ../3d/ (outside /inside/, so the Inside vite build never wipes it):
  <slug>.glb           every visual mesh once, at its own origin, meshopt-packed
  <slug>.json          body tree (pos, quat, joint axis/range), geoms, home pose
  <slug>-license.txt   upstream licence
"""
import io
import json
import os
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET

import trimesh

ROBOTS = {
    'h2': {'slug': 'unitree-h2', 'xml': 'h2.xml', 'simplify': '0.15',
           'license': 'unitree_rl_mjlab-LICENSE.txt',
           'source': 'Unitree Robotics unitree_rl_mjlab 9a8e1313c762e7f21ca9543950c8323a7d24e230 (Apache-2.0). Simplified and packed by Ademvnion. Standing pose added.'},
    'spot': {'slug': 'boston-dynamics-spot', 'xml': 'spot.xml', 'key': 'home', 'simplify': '0.42',
             'source': 'MuJoCo Menagerie boston_dynamics_spot 0b8773ab (Clearpath Robotics Inc., BSD-3-Clause)'},
    'go1': {'slug': 'unitree-go1', 'xml': 'go1.xml', 'key': 'home', 'simplify': '0.2',
            'source': 'MuJoCo Menagerie unitree_go1 (Unitree, BSD-3-Clause)'},
    'g1': {'slug': 'unitree-g1', 'xml': 'g1.xml', 'key': 'stand', 'simplify': '0.1',
           'source': 'MuJoCo Menagerie unitree_g1 (Unitree, BSD-3-Clause)'},
}

name = sys.argv[1] if len(sys.argv) > 1 else 'go1'
cfg = ROBOTS[name]
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(HERE, name)
OUT = os.path.join(HERE, '..', '3d')

root = ET.parse(os.path.join(SRC, cfg['xml'])).getroot()
mats = {m.get('name'): [float(x) for x in m.get('rgba').split()] for m in root.iter('material')}
mesh_file = {}
for m in root.find('asset').iter('mesh'):
    f = m.get('file')
    mesh_file[m.get('name') or os.path.splitext(f)[0]] = f

# Defaults by class: joint axis/range and the visual geom's material.
cls = {}
def walk_defaults(el, inherited):
    for d in el.findall('default'):
        mine = dict(inherited)
        j = d.find('joint')
        if j is not None:
            if j.get('axis'): mine['axis'] = [float(x) for x in j.get('axis').split()]
            if j.get('range'): mine['range'] = [float(x) for x in j.get('range').split()]
        g = d.find('geom')
        if g is not None and g.get('material'): mine['material'] = g.get('material')
        if d.get('class'): cls[d.get('class')] = mine
        walk_defaults(d, mine)
walk_defaults(root.find('default'), {})

floats = lambda s, d: [float(x) for x in s.split()] if s else d
bodies, geoms, hinge_order = [], [], []
def walk(el, parent, childclass):
    for b in el.findall('body'):
        cc = b.get('childclass') or childclass
        j = b.find('joint')
        jd = None
        if j is not None and j.get('type', 'hinge') == 'hinge':
            c = dict(cls.get(cc, {}))
            c.update(cls.get(j.get('class'), {}))
            axis = floats(j.get('axis'), c.get('axis', [0, 0, 1]))
            rng = floats(j.get('range'), c.get('range', [-3.14, 3.14]))
            jd = {'name': j.get('name'), 'axis': axis, 'range': rng}
            hinge_order.append(j.get('name'))
        bodies.append({'name': b.get('name'), 'parent': parent, 'pos': floats(b.get('pos'), [0, 0, 0]),
                       'quat': floats(b.get('quat'), [1, 0, 0, 0]), 'joint': jd})
        for g in b.findall('geom'):
            # H2's feet specify visual group 1 directly instead of using the class.
            visual = g.get('class') == 'visual' or (name == 'h2' and g.get('group') == '1')
            if g.get('mesh') is None or not visual:
                continue
            mat = g.get('material') or cls.get('visual', {}).get('material')
            color = mats[mat][:3] if mat else floats(g.get('rgba'), [])[:3]
            if name == 'h2':
                color = [0.12 if color[0] < .5 else .8] * 3
            geoms.append({'body': b.get('name'), 'mesh': g.get('mesh'), 'color': color,
                          'pos': floats(g.get('pos'), [0, 0, 0]), 'quat': floats(g.get('quat'), [1, 0, 0, 0])})
        walk(b, b.get('name'), cc)
walk(root.find('worldbody'), None, None)

if name == 'spot':
    for g in geoms:
        g['color'] = [0.85 if g['color'][0] > 0.5 else 0.1] * 3
        # Same links on each side front and rear, but the rear hips face backwards.
        if g['mesh'].startswith('rear_') and '_leg' in g['mesh']:
            side = 'right' if g['body'].startswith('hr') else 'left'
            g['mesh'] = f"front_{side}_" + g['mesh'].split('_', 2)[2]

if name == 'h2':
    # The training XML has no keyframe. Zero elbows point straight forward.
    home = dict.fromkeys(hinge_order, 0.)
    for side, sign in [('left', 1), ('right', -1)]:
        home[side + '_shoulder_roll_joint'] = sign * .12
        home[side + '_shoulder_pitch_joint'] = .11
        home[side + '_elbow_joint'] = 1.21
    height = bodies[0]['pos'][2]
    assert len(geoms) == 34 and len(home) == 29
else:
    key = [k for k in root.iter('key') if k.get('name') == cfg['key']][0]
    qpos = [float(x) for x in key.get('qpos').split()]
    home = dict(zip(hinge_order, qpos[7:]))
    height = qpos[2]

os.makedirs(OUT, exist_ok=True)
data = {'source': cfg['source'], 'bodies': bodies, 'geoms': geoms, 'home_height': height, 'home': home}
io.open(os.path.join(OUT, cfg['slug'] + '.json'), 'w', encoding='utf-8', newline='\n').write(
    json.dumps(data, separators=(',', ':')))

scene = trimesh.Scene()
for m in sorted({g['mesh'] for g in geoms}):
    mesh = trimesh.load(os.path.join(SRC, 'assets', mesh_file[m]), force='mesh', skip_materials=True)
    if name == 'spot':
        mesh.merge_vertices(merge_tex=True, merge_norm=True)
        mesh = trimesh.Trimesh(mesh.vertices, mesh.faces, process=False)
    scene.add_geometry(mesh, node_name=m, geom_name=m)
tmp = os.path.join(SRC, 'scene.glb')
scene.export(tmp)
out = os.path.join(OUT, cfg['slug'] + '.glb')
subprocess.run(['npx', 'gltfpack', '-i', tmp, '-o', out, '-si', cfg['simplify'], '-sa', '-cc', '-kn', '-km', '-vp', '14'],
               check=True, shell=True, cwd=HERE)
shutil.copy(os.path.join(SRC, cfg.get('license', 'LICENSE')), os.path.join(OUT, cfg['slug'] + '-license.txt'))
print(name, len(bodies), 'bodies', len(geoms), 'geoms', len(home), 'joints;',
      cfg['slug'] + '.glb', os.path.getsize(out) // 1024, 'KB')
