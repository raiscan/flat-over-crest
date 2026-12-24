# Sources: assets/ui

| Asset | Page | Author | Licence |
|---|---|---|---|
| `BarlowCondensed-Medium.woff2`, `BarlowCondensed-SemiBold.woff2`, `BarlowCondensed-Bold.woff2` (Barlow Condensed 500, 600, 700) | https://github.com/google/fonts/tree/main/ofl/barlowcondensed (upstream https://github.com/jpt/barlow) | The Barlow Project Authors (Jeremy Tribby) | SIL Open Font License 1.1, see `OFL-Barlow.txt` |
| `BarlowSemiCondensed-Regular.woff2`, `BarlowSemiCondensed-Medium.woff2` (Barlow Semi Condensed 400, 500) | https://github.com/google/fonts/tree/main/ofl/barlowsemicondensed | The Barlow Project Authors (Jeremy Tribby) | SIL Open Font License 1.1, see `OFL-Barlow.txt` |

The fonts are subsets (Basic Latin, Latin-1, a few dashes and quotes; features kern, tnum, pnum, lnum, case, liga, frac) made with
`pyftsubset` from the TTF files of the Google Fonts repository; the raw files are in `cache/ui/fonts/`. The OFL allows subsetting and
embedding; the fonts are loaded under the family names "FOC Cond" and "FOC Text", not under the reserved name.

Everything else in the interface (logotype, emblem, pace-note signs, icons) is drawn in code in `src/ui/glyphs.ts` and made for this game.
