#!/bin/sh
# sheet.sh car_u biscuit    garage, seat, chase and both clay views of the finished model on one page: art/<car>/work/sheet.jpg
cd "$(dirname "$0")/../.." || exit 1; W=art/$1/work; O=shots/rx/$2; R=${3:-soggy-1}
magick montage "$O/garage.jpg" "$O/road-$R-1.jpg" "$O/road-$R-0.jpg" "$O/road-$R-3.jpg" -tile 2x -geometry 960x540+4+4 "$W/a.jpg"; magick "$W/a.jpg" \( "$W/glb.jpg" -crop 1200x675 +repage -resize 960x +append \) -append -quality 88 "$W/sheet.jpg"
