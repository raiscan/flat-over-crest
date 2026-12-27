# The opening

The same table as the map, with the houses, woods and landmarks left for the clockmaker. The career still goes straight to its map.

## Scale

Draw in map units. X goes east, Y up and Z south. The middle of the green is at (0, .195, 0), the sea at 0. `SURVEY`, `GREEN`, `offset` and `height(land, x, z)` are the map's own. One map unit is **12 renderer metres**. Only the camera, car poses and shaders need the factor. The Pip is .292 long and .130 across. Its origin belongs on the road at the middle of the wheelbase. Keep its wheels in metres.

`new Atlas(r, 12).build(small)` gives the bare table and its guest scene, including the window, the varnish and the ring of tea. The lane along the green is .208 wide, with the top at .233 on the flat. Follow the points in `itinerary`. The strips sit .038 above the higher of the centre and the two samples .044 either side, with a fraction more at crossings to keep the paint apart. The dotted runs are ferry crossings.
