"""Fetch the exact CC0 material and scan inputs into the ignored plant cache."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import shutil
from urllib.request import Request, urlopen

ROOT=Path(__file__).resolve().parents[2]
CACHE=ROOT/"cache/plants"
API="https://api.polyhaven.com"
CLIENT="asset-fetch/1.0"


def opened(url):
    return urlopen(Request(url,headers={"User-Agent":CLIENT}),timeout=120)


def download(info,path):
    if path.is_file() and info.get("size",path.stat().st_size)==path.stat().st_size:
        return
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix(path.suffix+".part")
    with opened(info["url"]) as src,tmp.open("wb") as out:
        shutil.copyfileobj(src,out)
    if tmp.stat().st_size!=info.get("size",tmp.stat().st_size):
        raise OSError(f"Incomplete source file {path.name}")
    tmp.replace(path)
    print(path.relative_to(ROOT),flush=True)


def asset(name):
    p=CACHE/f"{name}.json"
    if p.exists():
        return json.loads(p.read_text())
    with opened(f"{API}/files/{name}") as response:
        data=json.load(response)
    p.write_text(json.dumps(data))
    return data


def maps(name,fields):
    data=asset(name)
    for field,res,ext in fields:
        item=data[field][res][ext]
        download(item,CACHE/Path(item["url"]).name)


def model(name,kind):
    item=asset(name)[kind]["1k"][kind]
    p=CACHE/name/Path(item["url"]).name
    download(item,p)
    if kind=="gltf":
        for relative,part in item.get("include",{}).items():
            download(part,p.parent/relative)


def conifer(name):
    model(name,"blend")
    maps(name,[(f"twig_{k}","2k","png" if k=="alpha" else "jpg") for k in ("alpha","diff","nor_gl","rough")]+
         [(f"bark_{k}","1k","jpg") for k in ("diff","nor_gl","rough")])


if __name__=="__main__":
    CACHE.mkdir(parents=True,exist_ok=True)
    p=CACHE/"polyhaven-models.json"
    if not p.exists():
        with opened(f"{API}/assets?t=models") as response:
            p.write_bytes(response.read())
    with ThreadPoolExecutor(6) as pool:
        jobs=[pool.submit(conifer,name) for name in ("fir_tree_01","pine_tree_01")]
        jobs.extend(pool.submit(model,name,"gltf") for name in (
            "tree_stump_01","tree_stump_02","dead_tree_trunk","pine_roots","dry_branches_medium_01"
        ))
        jobs.extend(pool.submit(maps,name,[(field,"1k","png" if field=="Alpha" else "jpg")
                                           for field in ("Diffuse","nor_gl","Rough","Alpha")])
                    for name in ("fern_02","moss_01"))
        jobs.extend(pool.submit(maps,name,[(field,"2k","jpg") for field in ("Diffuse","nor_gl","Rough")])
                    for name in ("forrest_ground_01","rocky_trail","gravel","forest_ground_04"))
        jobs.append(pool.submit(maps,"kloofendal_overcast_puresky",[("hdri","2k","hdr")]))
        for j in jobs:
            j.result()
