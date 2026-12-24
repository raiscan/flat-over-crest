#!/bin/sh
# cock.sh name : cockpit ahead / left / right and the bonnet camera, fixed to the car as in the game (the field of view tells them apart)
cd "$(dirname "$0")/../../.." || exit 1; . art/heavy.sh
JS='(() => { const b = bench, c = b.scene.car; c.rpm = 5200; c.speed = 24;
 const rot = v => { const [x,y,z,w] = c.quat, t = [2*(y*v[2]-z*v[1]), 2*(z*v[0]-x*v[2]), 2*(x*v[1]-y*v[0])]; return [v[0]+w*t[0]+y*t[2]-z*t[1], v[1]+w*t[1]+z*t[0]-x*t[2], v[2]+w*t[2]+x*t[1]-y*t[0]]; };
 b.before.unshift(() => { const f = Math.round(b.r.view.fov * 180 / Math.PI), on = f === 54, yaw = f === 61 ? .7 : f === 62 ? -.7 : 0, pitch = f === 60 ? -.0575 : on ? -.0375 : -.2, eye = on ? [0, 1.025, -1.05] : [.36, 1.01, 0];
  const p = rot(eye).map((v, i) => v + c.pos[i]), d = rot([-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]); b.r.view.look(p, p.map((v, i) => v + d[i])); b.r.view.near = .07;
  const k = b.scene.camera; k.mode = on ? "bonnet" : "cockpit"; k.pos = [...b.r.view.pos]; k.right = [...b.r.view.right]; k.up = [...b.r.view.up]; k.back = [...b.r.view.back]; }); })()'
heavy --cores 3 --mem 2G --vram 2700M --est 10s --label "dorata: look" -- bun tools/shot.ts --out shots/dorata/$1 --size 1600x900 --scale 1 --car "${2:-140},0.4,0" --query "stage=glen-1&car=dorata" --js "$JS" "140,0,1,0,0,60" "140,0,1,0,0,61" "140,0,1,0,0,62" "140,0,1,0,0,54" > art/car_d/work/game_$1.log 2>&1
grep "ms/frame\|rror" art/car_d/work/game_$1.log
