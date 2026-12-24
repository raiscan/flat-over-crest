"""python art/animals/build.py [giraffe zebra ...] [--bake] : makes the animals anew (cache/ground/venv/bin/python; needs Blender)."""
import sys
from pathlib import Path
sys.dont_write_bytecode = True; sys.path.insert(0, str(Path(__file__).parent))
import africa

ALL = [africa.Giraffe, africa.Elephant, africa.Calf, africa.Zebra]
try:
    import north; ALL += north.ALL
except ModuleNotFoundError: pass
want = [a for a in sys.argv[1:] if not a.startswith('--')]
for c in ALL:
    if not want or c.name in want: c().build('--bake' in sys.argv)
