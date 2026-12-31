# Roadside props and crowd sources

The roadside models, crowd clothing, atlas and motion were made for Flat Over Crest. Build them with `python art/props/build.py`. Event lettering and the flag use the fictional Corran Rally, Arcvale and Veltrex names already established in `art/car_b/textures.py`.

The atlas lettering uses locally installed DejaVu Sans and DejaVu Sans Condensed Bold where available. [DejaVu Fonts Authors, Bitstream Vera and Arev font licences](https://dejavu-fonts.github.io/License.html).

## People

The spectators, marshals and photographers are built by `art/props/people/make.py` (start it with `python art/props/build.py --only crowd`). Body, faces and most clothes come from MakeHuman and its community, everything below is CC0. The packs are unpacked under `cache/props/packs/<pack>/`, the add-on under `cache/props/mpfb/`; neither is part of the project. The licence of each piece was read from the table on the page of its pack.

- **Body, hands, face shapes, skin weights**: MPFB 2.0.18 / MakeHuman `hm08` core assets. Copyright holders of the base mesh at release were Data Collection AB, Joel Palmius and Jonas Hauquier; released as CC0. [Blender Extensions page](https://extensions.blender.org/add-ons/mpfb/), [core asset licence](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md).
- **MakeHuman system assets**, author `makehuman_system`, CC0. [Pack page](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). Skins `young/middleage/old_caucasian_male/female`, `young_caucasian_male2/female2`, `young_african_male`, `middleage_african_female`, `young_asian_male/female`; `low-poly` eyes with four colours; `teeth_base` (only its place, the teeth are our own); eyebrows `001 004 007 009`; hair `short01 short02 short03 bob01 bob02 ponytail01 long01`; clothes `male_casualsuit03/04/05`, `female_casualsuit01`, `female_elegantsuit01`, `fedora01`, `shoes01/02/04/05`. The badge on the two T-shirts is replaced by plain cloth.
- **Shirts 01**, CC0. [Pack page](https://static.makehumancommunity.org/assets/assetpacks/shirts01.html). `toigo_fisherman_sweater` by MargaretToigo, `namuhekam_male_polo_shirt` by namuhekam.
- **Pants 01**, CC0. [Pack page](https://static.makehumancommunity.org/assets/assetpacks/pants01.html). `cortu_cargo_pants` by Cortu, `toigo_wool_pants` by MargaretToigo.
- **Hats 01**, CC0. [Pack page](https://static.makehumancommunity.org/assets/assetpacks/hats01.html). `jujube_newsboy_cap` by jujube; a baseball cap (`toigo_maga_hat`) by MargaretToigo, for its shape only: its own picture is not used, ours is plain cloth without any lettering.
- **Shoes 01**, CC0. [Pack page](https://static.makehumancommunity.org/assets/assetpacks/shoes01.html). `toigo_ankle_boots_male` by MargaretToigo.
- **Made for the game**: waterproof jackets, parkas, padded jackets, collars and hoods, woolly hats, scarves, bobbles, marshals' vests, wellingtons, gloves, rucksacks, glasses, beards, flags, air horns, boards, telephones and cameras, and the poses.
