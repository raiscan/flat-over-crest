"""Atomically swap a fully verified workprint into the live car folder."""

import ctypes
import os
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parent
LIVE=ROOT/"out"
CACHE=ROOT.parents[1]/"cache/car_b"

def publish(candidate):
    stage=candidate.resolve()
    if not stage.is_dir() or not stage.is_relative_to(CACHE) or stage==CACHE:
        raise ValueError(f"Expected a staging directory under {CACHE}")
    for name in ("car.glb","car_lod1.glb","car_lod2.glb","car_proxy.glb",
                 "tex/number.json","tex/digits.png","renders/15_chase.png","REPORT.md","STATUS.txt"):
        if not (stage/name).is_file():
            raise FileNotFoundError(stage/name)
    if not LIVE.exists():
        stage.replace(LIVE)
        return
    # This project and its ignored cache share the same filesystem. Exchange
    # keeps the known-good directory available until the replacement is ready.
    at_fdcwd=-100
    rename_exchange=2
    libc=ctypes.CDLL(None,use_errno=True)
    renameat2=libc.renameat2
    renameat2.argtypes=(ctypes.c_int,ctypes.c_char_p,ctypes.c_int,ctypes.c_char_p,ctypes.c_uint)
    renameat2.restype=ctypes.c_int
    result=renameat2(at_fdcwd,os.fsencode(stage),at_fdcwd,os.fsencode(LIVE),rename_exchange)
    if result:
        err=ctypes.get_errno()
        raise OSError(err,os.strerror(err),stage,None,LIVE)

if __name__=="__main__":
    if len(sys.argv)!=2:
        raise SystemExit("usage: python3 art/car_b/publish.py CACHE_STAGE")
    publish(Path(sys.argv[1]))

