# Eleven Winters

The motor club plays the opening. One bar of 6/8 takes 1½ seconds. There are 64 bars, two beats to a bar, 80 beats a minute. Bar 1 starts in the dark.

## The tune

The five-cylinder has the first go, in bar 3. Two pulls on D, a step up to E, down to B and home. The lengths in quavers are 1½, ½, 1, 2, 1. The indicator clicks on the two beats. The door comes in at bar 5. The first glimpse of the whole table gets a D chord at 8.125 seconds. The horns put an E on top, a semiquaver before the beat.

The horns get sixteen bars from bar 9. The first E hangs over the bar line while the chord changes under it. The same call comes back a fourth higher at the harbour. The numbers after the notes count quavers. Middle C is C4. A dash is a rest and a dot means the previous note is still sounding.

| Bar | Bass | Horns | Bar | Bass | Horns |
|---|---|---|---|---|---|
| 9 | D | F♯4/2 A4/1 E5/4 | 17 | G | B4/2 D5/1 A5/4 |
| 10 | D | · D5/2 B4/2 A4/1 | 18 | A | · G5/2 E5/2 D5/1 |
| 11 | B | D5/5 E5/1 | 19 | B | F♯5/3 D5/2 A4/1 |
| 12 | A | A4/4 –/2 | 20 | F♯ | E5/4 –/2 |
| 13 | F♯ | F♯4/2 A4/1 E5/4 | 21 | G | D5/2 B4/1 G4/2 A4/1 |
| 14 | C | · D5/2 B4/2 A4/1 | 22 | B♭ | D5/4 C5/1 B♭4/1 |
| 15 | B | G4/2 B4/1 D5/3 | 23 | A | A4/2 E5/1 C♯5/3 |
| 16 | A | C♯5/5 –/1 | 24 | D | D5/5 –/1 |

In the north the turbo takes four long notes, F♯, E, D and C♯. Each tier of the tree brings another bell. The lamps go all the way up to C♯6. At 48 seconds the indicator stops. There's one Bock back at the bench, turning over, pulling away and missing a beat as the gear goes in. It drops to idle for Arthur at 50½ seconds. The sip and the saucer belong to him too.

The tune comes back at 54 seconds. The high strings take three steps against the two of the indicator from bar 45. At Eldvik the bass goes B♭, C, A, A. Two holes in the lid of the kettle take the tune up to E6 at 82½ seconds. The lid goes first. Four cups land on the tray in quick succession. Everything lands on D at 84, with the E from the very first call still in it. The band fades out by 88. The letters hit their stops, the rings lock at 88½ and the S comes in a beat late. The sheep pulls the cord. The last bar is silent.

## How the cars play it

- [The score](../art/audio/opening/score.py) has one line per bar. Change the bass and inner parts in the first column, the five pulls in the second and the tune in the third. The tune counts from the start of each bar. Leave space in the next bar for a held note.
- [The garage](../art/audio/opening/garage.ts) drives the game's engine model at 120 times the frequency divided by the number of cylinders. That makes one firing per cycle of the note. The Bock and Fubuki take the short strokes. The Bull holds the bass. The flywheel has less speed variation at idle. The mixer adds the preceding firings a period apart to bring out the note in the burble. It strengthens four adjacent overtones of the Bull above 300 Hz so there's a bass line on a small speaker.
- [The players](../art/audio/opening/players.py) use the overtones, attack and bend of the game's horns. One trumpet from each car is cut to length. The horns arrive a few milliseconds apart. Behind them are bowed strings made from a vibrating bridge, a moving finger and a little noise. The drums are the door, boot, wheel nuts, jack and the Bull's exhaust on a change of gear.
- [The bench](../art/audio/opening/foley.py) makes the moving parts, the switch, the animals and the kettle. Arthur's “That’ll do” comes from `praise2` in his existing common bank. His cup and saucer are on the recording. Use `--no-voice` to leave him out.

## Put it back together

Run from the root with Bun, FFmpeg with libmp3lame and the co-driver Python environment. The render used Bun 1.4.4, FFmpeg 9.0.2, Python 3.14.10, NumPy 2.5.5, SciPy 1.18.1, soundfile 0.14.0 and libsndfile 1.2.2. The seeds are fixed. Keep the same tools for byte comparisons.

```sh
out=$(mktemp -d "$HOME/scratch/agent-tmp/runtime/task-XXXXXXXX")
export TMPDIR="$out" OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 AGENT_RUN_PRIORITY=background
agent-run --cores 2 --mem 640M --est 42s --label 'foc music: full mix' -- python -B art/audio/opening/mix.py --out "$out"
agent-run --cores 2 --mem 448M --est 10s --label 'foc music: file checks' -- python -B art/audio/opening/check.py "$out"
```

[The saved cues](../art/audio/opening/cues.json) come from the camera in the recorder. The 106 marks include both switches, the rings locking and the sheep. Arthur follows the score. The roll of type belongs to the lock at 88½. Its stops follow the letter centres in [the badge](../src/gfx/opening/works/badge.ts). The last switch marks the end of the pull which starts at 94.13. The latch clicks 33 ms before black, leaving the MP3 filter time to die away. To try a new flight, run `bun tools/opening.ts --cues "$out/cues.json"` in the matching picture checkout. Give `mix.py` the extra arguments `--cues "$out/cues.json"`. Keep that JSON as `art/audio/opening/cues.json` with the matching `assets/audio/opening.mp3` when the edit is settled.

Each cue has `at` in seconds from black, `land`, `kind`, optional `long` in seconds, `weight` from 0 to 1, screen `x` from −1 to 1 and `distance` in renderer metres. Include both switches. [The mixer](../art/audio/opening/mix.py) takes the top off distant sounds and eases the drum part back under a closing latch. The `FEATURE` table brings a few sounds forward. A smaller number brings the sound closer to the band. In `levels.csv` the last column compares the loudest 40 ms of each direct sound with the music at the same instant, in mono from 210 to 7600 Hz before room and master gain.

`opening.wav` and the five stems `engines`, `tune`, `drums`, `body` and `machinery` are 48 kHz, 24-bit stereo. All start at zero. Add the stems at unity. Each includes its share of the room sound, with the same master gain on every stem. Only the 128 kbit/s MP3 goes in the game. [The check](../art/audio/opening/check.py) reads both files back, checks length, levels, alignment, silence at black and the sum of the stems. It folds the mix to mono at 300–4200 Hz and 150–7800 Hz. It measures the tune against the engines and machinery, the bass overtones against neighbouring frequencies, the two beats against the intervening quavers and Arthur against the Bock. The character of the sound and the clarity of the words still need an ear.
