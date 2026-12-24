# The co-driver's voice

One command makes everything again: asks for what is missing, listens, chooses, puts it on the radio, packs the banks.

    cache/audio/codriver-venv/bin/python art/audio/codriver/make.py --voice orus
    cache/audio/codriver-venv/bin/python art/audio/codriver/check.py --voice orus

The second line hears the finished mp3s once more, cut up as the game does it. It is light work: the listening is done by the service.

**Another voice:** the table `VOICES` at the top of `make.py` is the only place that names model, voice and instructions. Add one there,
pass its name with `--voice`, and make it the new `VOICE` when it stays. A whole new voice costs about two dollars (ElevenLabs about one for every take of
everything, so give it `--takes 2`); `--most 2` starts no further round once that much is spent. What was asked once lies in `cache/audio/codriver` and is never paid for again.

**After the stages change** (roads, notes, wording of calls): `bun tools/calls.ts art/audio/codriver/calls.json`, now and then
`bun tools/calls.ts --random 96 art/audio/codriver/random.json`, then the command above. It asks only for the new phrases.
`bun test test/audio` says when this is needed.

The python needs `numpy scipy soundfile` (`python3 -m venv cache/audio/codriver-venv`, then pip). The recogniser is whisper-large-v3, also at
OpenRouter. **One hearing proves little:** it gets a middling take right four times out of five, so whoever picks by one hearing picks the lucky
ones. `make.py` therefore hears every take eight times, clean and on the radio, each time after two calls the recogniser knows, and takes the first
that is right each time. `check.py` listens after two other calls. Its count is the honest one, as long as nobody picks takes by it.
On 24 December 2026: 445 of 450 right all eight times; check.py 430 of 449 (the first voice, heard the same way: 393 of 419).

| File | What it does |
|---|---|
| `make.py` | the voice, the takes, the choice, the banks |
| `words.py` | what he says for every clip, call and remark; which blocks random stages get |
| `speak.py` | asks OpenRouter, keeps every answer |
| `ears.py` | cuts recordings into calls, tightens pauses, measures pitch and tempo, hears the words with a recogniser |
| `check.py` | hears the finished banks, and joined calls of random stages; loudness, cut edges, time |
| `radio.py` | the intercom: band, leveller, amplifier, hiss, switch |
| `judge.py`, `incar.py` | a second opinion from a model that hears, and a mix over engine and gravel |
| `calls.json`, `random.json` | every call of the fixed stages; how often calls occur on 96 random ones |
| `before.json` | how long the first voice took for each clip: no call may take longer |

In the game: `src/audio/voice.ts` (which recordings make a message), `mixer.ts` `speak()` (switch, hiss, order).
Banks: `assets/audio/voice-common.mp3` (single words, remarks, switch, hiss; always there), `voice-<stage id>.mp3` (whole calls, only while that
stage is driven), `voice-random.mp3` (whole notes and the likeliest calls), index in `codriver.json`.
