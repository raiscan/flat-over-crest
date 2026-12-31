# Audio sources

| Assets | Source | Creator | Licence or terms |
|---|---|---|---|
| Engine pressure-wave models | Original project models of cylinder pressure, exhaust pipes, turbochargers and what burns behind them. | Flat Over Crest development | Project code and assets |
| `voices/<name>/*` | Generated speech: model `google/gemini-3.8-flash-tts`, stock voices, through [OpenRouter](https://openrouter.ai/). Cut, checked by a speech recogniser and put through a rally intercom by the project's own `art/audio/codriver`. The switch and the hiss are made by the same code. Nobody's real voice is imitated. | Flat Over Crest development using Google Gemini speech | Generated output under the applicable Google and OpenRouter service terms |
| `lava.mp3` | Made from numbers by the project's own `art/lava/bed.py`: shaped noise and single damped tones, no recording. | Flat Over Crest development | Project code and assets |
| Road and place loops, `events.mp3`, `ui.mp3` | [Sound](https://chatgpt.com/) generated takes, trimmed and packed for the game | Flat Over Crest development using OpenAI Sound | Generated output under the applicable OpenAI service terms |
| Menu, showroom, mode and results music | Original scores and instruments in `src/audio/{menu,garage,shed,privateer,champs,dust,two,results}-music.ts`. Oscillators, periodic waves and seeded noise, no recordings. | Project development | Project code and assets |
| `menu.mp3`, `results.mp3` (previous recordings, kept on disk for comparison) | [Sound](https://chatgpt.com/) original instrumental takes, edited for looping and cue length | Flat Over Crest development using OpenAI Sound | Generated output under the applicable OpenAI service terms |
| `loose.mp3` (straw, fence, boards, poles, tape, and how they land) | Made by the project's own code, `art/audio/loose.ts`: filtered noise and ringing bars. No recordings. | Flat Over Crest development | Project code and assets |
| `opening.mp3` (Eleven Winters) | Original score and effects made in `art/audio/opening` with the game's engine model and horn spectra. Arthur's line, sip and saucer come from `praise2` in the existing common voice bank above. | Flat Over Crest development | Project code and assets, existing voice terms above |
