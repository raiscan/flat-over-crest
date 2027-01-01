# The co-drivers' voices

Each of them is made by the same four commands (`py` is `cache/audio/codriver-venv/bin/python`; it needs `numpy scipy soundfile`):

    py art/audio/codriver/make.py rory       # asks for the takes, listens, chooses, puts them on the radio, packs the banks
    py art/audio/codriver/check.py rory      # hears the finished banks once more, cut up as the game does it: the honest count
    py art/audio/codriver/hello.py rory      # three seconds in which he says who he is
    py art/audio/codriver/place.py rory      # puts the finished folder into the game, all files in one go

Until `place.py` everything lies in `cache/audio/codriver/out/<name>`. Rory also reads the menu aloud: `menu.py rory`, before `place.py`. After a change in `menu.json` it asks only for the new texts;
`--again horn,race` says some anew. `place.py` also writes a line into `DONE.txt`.

**Who they are** stands in `voices.py`, the only place that names models, voices, accents, scenes, directions and remarks. A new one needs a line in `VOICES`,
one in `HELLO`, and own remarks in `LINES` where the usual ones do not suit. `size` makes a voice bigger or smaller, `aged` older; `tease` are remarks
said before a call for the tone only and cut away again, `sample` names remarks that stay the very recordings somebody chose by ear. `accents.py` and `round4.py` are where they are auditioned first: `probe` (is he understood on the
radio?), `where` (a model that hears is asked, without a hint, where the speaker comes from), `build` (files for the ear). That model tells London from Leeds
and an actor from a native, but **not Scotland from Ulster**: for that ask somebody who lives there.

**Money:** what was asked once lies in `cache/audio/codriver` and is never paid for again. The key may have a limit of its own (`allowed` looks at both), and the service
allows an account 60 requests a minute: `speak.py` keeps everything that runs here together below that.
Listening makes up half of the bill and nearly all of the waiting, so let a graphics card with 6 GB to spare do it: `listen.py` runs the same recogniser here, and with
`EARS=http://127.0.0.1:5290` in front the commands above ask it. A voice then costs half a dollar to a dollar and takes ten minutes; without it twice as much, and hours.
`cache/audio/codriver/budget.json` holds the limit for everything together (`speak.py`, `allowed`).

**After the stages change** (roads, notes, wording of calls): `bun tools/calls.ts art/audio/codriver/calls.json`, now and then
`bun tools/calls.ts --random 96 art/audio/codriver/random.json`, then the commands above for every voice. They ask only for the new phrases.
`bun test test/audio` says when this is needed.

**One more stage** for voices that are already in the game: its calls into `calls.json`, then `stage.py rory noel-1`, `check.py`, `place.py`. Only what nobody has said yet is asked for, and only one bank is new.
`stage.py --ask` only records, which is waiting and not work: all voices side by side first, then the listening. A second run of `stage.py` gives whatever was not understood every time three more takes.
`stage.py --join` asks for nothing at all: a call that nobody has said is put together from pieces of others that are understood. That is for the day when roads change and there is no money left.
Three stages for fourteen voices took 1.80 dollars and twenty minutes like that.
Every voice in the game needs it, or the test finds them unequal. The welcome to a later place (`LOCAL` in `words.py`) lies in the bank of its stages, not in `voice-common`. Circuits and the Dust Run have no bank of their own: their welcomes (`AWAY`) lie at the end of `voice-random`, and `stage.py rory random` makes them without touching the calls in front.

**One hearing proves little.** The recogniser (whisper-large-v3) gets a middling take right four times out of five, so whoever picks by one hearing picks the
lucky ones. `make.py` hears a take after two different calls that the recogniser knows, and the first that is right three times in a row wins; what gets lost on
the radio every time is put on a slightly gentler one (`clear` in `radio.py`), and if nothing helps, the call is joined from pieces that are understood.
`check.py` listens after a third call. Its count is honest as long as nobody picks takes by it. It marks with `XX` what was heard as another number or direction:
of those there should be none.

| File | What it does |
|---|---|
| `voices.py` | who the co-drivers are, how they are asked, what they say besides the calls |
| `make.py` | the takes, the choice, the banks |
| `check.py`, `hello.py`, `menu.py`, `place.py` | the last word; the greeting; the menu read aloud; into the game |
| `words.py`, `finnish.py` | what is said for every clip, call and remark, in English and in Finnish; which blocks random stages get |
| `speak.py` | asks OpenRouter, keeps every answer, watches the money |
| `ears.py` | cuts recordings into calls, tightens pauses, measures pitch and tempo, hears the words with a recogniser |
| `listen.py` | that recogniser on one's own graphics card |
| `radio.py` | the intercom: band, leveller, amplifier, hiss, switch, in four strengths; the game uses `mild` |
| `frail.py` | what ninety-three years do to a voice: tremor and breath for Gran, strong in her remarks, faint in the calls |
| `audition.py`, `accents.py`, `round4.py`, `judge.py`, `incar.py` | auditions, a second opinion from a model that hears, a mix over engine and gravel |
| `calls.json`, `random.json` | every call of the fixed stages; how often calls occur on 96 random ones |
| `before.json` | how long the first voice took for each clip: nobody may take much longer (`slack` in `voices.py`) |
| `menu.json` | the words of the menus; `bun tools/unsaid.ts` lists those that are missing from the recordings, ready to be copied in |

In the game: `src/audio/voice.ts` (which recordings make a message), `mixer.ts` `speak()` (switch, hiss, order).
A folder `assets/audio/voices/<name>` holds `voice-common.mp3` (single words, remarks, switch, hiss; always there), `voice-<stage id>.mp3` (whole calls, only
while that stage is driven), `voice-random.mp3` (whole notes and the likeliest calls), `hello.mp3`, for Rory `voice-words.mp3`, and the index `codriver.json`.
