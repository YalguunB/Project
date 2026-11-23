# assets/export_explorer.py: turns explorer_character.blend into frontend/assets/explorer.glb for the website.
# Run it with:  blender --background --python assets/export_explorer.py
# It groups the parts under pivots (Head_Rig, Eye_Rig.L/R, Mouth_Rig, Arm_Rig.L/R, Leg_Rig.L/R) so the site can animate them,
# applies the modifiers and merges small parts by material. Mesh names are "<part>~<material>~<pivot>"; visuals/explorer.js reads them.
# Optional, for a smaller file:  npx @gltf-transform/cli weld, then simplify --ratio 0.3 --error 0.001, then quantize.
import bpy, re, sys
import os
HERE=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE,'explorer_character.blend'))
D=bpy.data
for o in list(D.objects):
    if o.type in ('CAMERA','LIGHT') or o.name=='Ground': D.objects.remove(o, do_unlink=True)
root=D.objects['Explorer_Root']; coll=root.users_collection[0]
for o in D.objects:
    for m in o.modifiers:
        if m.type=='SUBSURF': m.levels=min(m.levels,1)
def empty(name, loc, parent):
    e=D.objects.new(name, None); coll.objects.link(e); e.location=loc; e.parent=parent; return e
bpy.context.view_layer.update()
head=empty('Head_Rig',(0,0,1.82),root)
eyeL=empty('Eye_Rig.L',(.106,-.25,2.0),root); eyeR=empty('Eye_Rig.R',(-.106,-.25,2.0),root)
armL=empty('Arm_Rig.L',(.3,0,1.68),root); armR=empty('Arm_Rig.R',(-.3,0,1.68),root)
legL=empty('Leg_Rig.L',(.17,0,1.0),root); legR=empty('Leg_Rig.R',(-.17,0,1.0),root)
mouthR=empty('Mouth_Rig',(0,-.2,1.885),root)
bpy.context.view_layer.update()
def reparent(o,p):
    mw=o.matrix_world.copy(); o.parent=p; o.matrix_world=mw
bpy.context.view_layer.update()
for e in (eyeL,eyeR,mouthR): reparent(e,head)
bpy.context.view_layer.update()
rules=[
 (r'^(Eye|Iris|IrisGlow|Pupil|Shine|Shine2|Lash)\.L$', eyeL), (r'^(Eye|Iris|IrisGlow|Pupil|Shine|Shine2|Lash)\.R$', eyeR),
 (r'^Mouth$', mouthR),
 (r'^(Head|Ear\.[LR]|Brow\.[LR]|Nose|Blush\.[LR]|HairCap|Bang(Top)?\.\d+|Side\.\d+|Back\.\d+|Hat_Rig)$', head),
 (r'^(Sleeve|Cuff|Wrist|Palm|Thumb|SleevePatch|SleeveLogo|SleevePatchRim)\.L$|^Finger\.L|^Watch', armL),
 (r'^(Sleeve|Cuff|Wrist|Palm|Thumb|SleevePatch|SleeveLogo|SleevePatchRim)\.R$|^Finger\.R', armR),
 (r'^(Leg|Sock|SockFold|ShortsLeg|ShortsCuff|CargoPocket|CargoFlap|CargoTab)\.L$|^SockStripe\.L|^Boot_Rig\.L$', legL),
 (r'^(Leg|Sock|SockFold|ShortsLeg|ShortsCuff|CargoPocket|CargoFlap|CargoTab)\.R$|^SockStripe\.R|^Boot_Rig\.R$', legR),
]
for o in list(D.objects):
    if o.parent is None or o.name.endswith('_Rig') or re.match(r'^(Eye|Arm|Leg)_Rig|^Mouth_Rig|^Head_Rig',o.name): continue
    for rx,p in rules:
        if re.search(rx,o.name): reparent(o,p); break
bpy.context.view_layer.update()
def cat(n):
    if re.match(r'^(Side|Back)\.\d+$',n): return 'hairside'
    if re.match(r'^(HairCap|Bang(Top)?\.\d+)$',n): return 'hairtop'
    if re.match(r'^(Hat(Brim|Crown|Band|Patch|PatchLogo)|BrimStitch)',n): return 'hat'
    if n.startswith('Goggle'): return 'goggles'
    if re.match(r'^(Backpack|BottlePocket|Bottle|BottleCap|Strap\.|StrapRing|ChestStrap|ChestBuckle)',n): return 'pack'
    if n.startswith('Watch'): return 'watch'
    return 'base'
# apply modifiers, then join meshes that share a parent, a category and the same materials
meshes=[o for o in D.objects if o.type=='MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active=meshes[0]
bpy.ops.object.convert(target='MESH')
groups={}
for o in [o for o in D.objects if o.type=='MESH']:
    key=(o.parent.name, cat(o.name), tuple(m.name for m in o.data.materials if m))
    groups.setdefault(key,[]).append(o)
for (par,c,mats),objs in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    if len(objs)>1: bpy.ops.object.join()
    ob=bpy.context.view_layer.objects.active
    ob.name=f"{c}~{'+'.join(mats)}~{par}"
for m in list(D.materials):
    if m.users==0: D.materials.remove(m)
tot=sum(len(o.data.vertices) for o in D.objects if o.type=='MESH')
print('meshes',len([o for o in D.objects if o.type=='MESH']),'verts',tot)
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE,'..','frontend','assets','explorer.glb'), export_format='GLB', export_apply=True, export_yup=True, export_cameras=False, export_lights=False, export_animations=False, export_texcoords=False, export_tangents=False)
