"""Paints the horse in space: blender -b -t 1 --python-exit-code 1 --python bake_horse.py, then python3 textures.py horse"""
import bpy, sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); bpy.ops.wm.read_factory_settings(use_empty=True)
import horse
os.makedirs(HERE + '/work', exist_ok=True); me = horse.painted(); horse.bake(me, HERE + '/work/')
