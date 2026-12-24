"""cuts the body into panels and keeps the result in cache/car_e, for the livery and the quick views"""
import bpy, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); bpy.ops.wm.read_factory_settings(use_empty=True)
import body; body.build_body(); print('cut ok')
