"""Fetch CC0 scans for this place into cache/ground/raw with the shared fetcher: python fetch.py sky|ground|model <source> [width]"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'ground'))
import fetch

kind, source, *rest = sys.argv[1:]
if kind == 'sky':
    fetch.sky(source)
elif kind == 'model':
    fetch.model(source)
else:
    fetch.ground(source, int(rest[0]) if rest else 2048)
print(kind, source, 'ready')
