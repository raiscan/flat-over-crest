"""Puts the whole thing together: every module once, then one mesh per node."""
import importlib, os, sys
import body, design as D
MODULES = ('chassis', 'wheels', 'engine', 'sheet', 'cabin', 'crew', 'horse')


def make(modules=MODULES):
    for m in modules:
        if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), m + '.py')): importlib.import_module(m).build()
    return {n: body.assemble(n) for n in body.PARTS}
