"""Regenerate the stage props and crowd assets from their original sources."""
from argparse import ArgumentParser
from pathlib import Path
from atlas import build as build_atlas
from dressing import common_models, house
from mesh import save_glb

def main():
    cli=ArgumentParser()
    cli.add_argument('--only',choices=('dressing','crowd','atlas'))
    args=cli.parse_args()
    output=Path(__file__).resolve().parents[2]/'assets'/'props'
    if args.only in (None,'atlas'):
        build_atlas(output/'surfaces.webp')
    if args.only in (None,'dressing'):
        save_glb(output/'dressing.glb',common_models())
        for place in ('glen','jarvi','fjell','col','terra'):
            save_glb(output/f'homes-{place}.glb',{
                f'{name}/{i}':house(place,name=='barn',i)
                for name in ('barn','cabin') for i in range(3)
            })
    if args.only in (None,'crowd'):
        from people import crowd_models
        for look in ('wet','warm','snow'):
            save_glb(output/f'crowd-{look}.glb',crowd_models(look))

if __name__=='__main__':
    main()
